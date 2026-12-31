let registry = null;

const ICON_COPY =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
const ICON_CHECK =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
const ICON_EXT =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>';

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function displayTarget(item) {
  return item.pathPrefix ? `${item.host}${item.pathPrefix}` : item.host;
}

function createRow(item, showStatus) {
  const statusHtml = showStatus
    ? `<span class="status" data-ping-url="${esc(item.url)}"><span class="status-dot"></span><span>Checking</span></span>`
    : `<span class="status online"><span class="status-dot"></span><span>Official</span></span>`;

  return `
    <div class="row" role="listitem">
      <div class="row-main">
        <div class="row-title-line">
          <a class="row-title" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.label)}</a>
          <span class="row-role">${esc(item.badge)}</span>
        </div>
        <span class="row-host">${esc(displayTarget(item))}</span>
        <span class="row-desc">${esc(item.description)}</span>
      </div>
      <div class="row-actions">
        ${statusHtml}
        <button type="button" class="icon-btn" data-copy="${esc(item.url)}" aria-label="Copy ${esc(item.label)} URL" title="Copy URL">${ICON_COPY}</button>
        <a class="icon-btn" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(item.label)}" title="Open">${ICON_EXT}</a>
      </div>
    </div>
  `;
}

function normalizeInput(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return {
      host: parsed.hostname.toLowerCase().replace(/^www\./, ''),
      pathname: parsed.pathname.toLowerCase(),
    };
  } catch {
    return null;
  }
}

function findOfficialMatch(input, data) {
  if (!input || !input.host) return null;
  const all = [
    ...data.officialWebsites.map((item) => ({ ...item, kind: 'Official Website' })),
    ...data.officialDownloads.map((item) => ({ ...item, kind: 'Official Download Mirror' })),
    ...data.officialCommunity.map((item) => ({ ...item, kind: 'Official Community Link' })),
  ];

  return all.find((item) => {
    const targetHost = item.host.toLowerCase().replace(/^www\./, '');
    if (input.host !== targetHost) return false;
    if (!item.pathPrefix) return true;
    const prefix = item.pathPrefix.toLowerCase();
    return (
      input.pathname === prefix ||
      input.pathname.startsWith(`${prefix}/`) ||
      input.pathname.startsWith(`${prefix}-`)
    );
  });
}

async function pingWebsite(pill) {
  const url = pill.getAttribute('data-ping-url');
  if (!url) return;
  pill.className = 'status';
  pill.lastElementChild.textContent = 'Checking';

  const start = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: controller.signal });
    const ms = Math.round(performance.now() - start);
    pill.className = 'status online';
    pill.lastElementChild.textContent = `${ms} ms`;
  } catch {
    pill.className = 'status offline';
    pill.lastElementChild.textContent = 'Offline';
  } finally {
    clearTimeout(timer);
  }
}

function checkAllWebsites() {
  document.querySelectorAll('[data-ping-url]').forEach((el) => {
    pingWebsite(el);
  });
}

function wireCopyButtons() {
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const url = btn.getAttribute('data-copy');
      if (!url) return;
      try {
        await navigator.clipboard.writeText(url);
        btn.classList.add('copied');
        btn.innerHTML = ICON_CHECK;
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.innerHTML = ICON_COPY;
        }, 1200);
      } catch {
        window.prompt('Copy URL:', url);
      }
    });
  });
}

function render(data) {
  document.getElementById('websites-list').innerHTML = data.officialWebsites
    .map((item) => createRow(item, true))
    .join('');
  document.getElementById('downloads-list').innerHTML = data.officialDownloads
    .map((item) => createRow(item, false))
    .join('');
  document.getElementById('community-list').innerHTML = data.officialCommunity
    .map((item) => createRow(item, false))
    .join('');

  if (data.updatedAt) {
    document.getElementById('updated-at').textContent = data.updatedAt;
  }

  wireCopyButtons();
  checkAllWebsites();
}

function wireChecker(data) {
  const form = document.getElementById('checker-form');
  const input = document.getElementById('domain-input');
  const result = document.getElementById('checker-result');

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const parsed = normalizeInput(input.value);
    result.hidden = false;

    if (!parsed) {
      result.className = 'checker-result unverified';
      result.innerHTML =
        '<strong>Invalid link.</strong> Enter a domain like <code>youkata-app.github.io</code>.';
      return;
    }

    const match = findOfficialMatch(parsed, data);
    if (match) {
      result.className = 'checker-result verified';
      result.innerHTML = `<strong>Verified ${esc(match.kind)}.</strong> <code>${esc(displayTarget(match))}</code> belongs to Youkata.`;
    } else {
      result.className = 'checker-result unverified';
      result.innerHTML = `<strong>Unrecognized domain.</strong> Do not download files or sign in on <code>${esc(parsed.host)}</code>.`;
    }
  });
}

async function init() {
  try {
    const res = await fetch('/domains.json', { cache: 'no-cache' });
    registry = await res.json();
    render(registry);
    wireChecker(registry);
    document.getElementById('recheck-btn').addEventListener('click', checkAllWebsites);
  } catch {
    document.getElementById('websites-list').innerHTML =
      '<div class="row"><div class="row-main"><span class="row-desc">Could not load domains.json. Visit <a class="row-host" href="https://youkata-app.github.io">youkata-app.github.io</a>.</span></div></div>';
  }
}

init();
