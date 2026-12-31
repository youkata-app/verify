let registry = null;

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

function createCard(item, showStatus) {
  const statusHtml = showStatus
    ? `<span class="status-pill" data-ping-url="${esc(item.url)}"><span class="status-dot"></span><span>Checking…</span></span>`
    : `<span class="status-pill online"><span class="status-dot"></span><span>Verified official</span></span>`;

  return `
    <a class="card" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">
      <div class="card-top">
        <span class="card-title">${esc(item.label)}</span>
        <span class="badge">${esc(item.badge)}</span>
      </div>
      <span class="card-host">${esc(displayTarget(item))}</span>
      <p class="card-desc">${esc(item.description)}</p>
      <div class="card-foot">
        ${statusHtml}
        <span>Open ↗</span>
      </div>
    </a>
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
    return input.pathname === prefix || input.pathname.startsWith(`${prefix}/`) || input.pathname.startsWith(`${prefix}-`);
  });
}

async function pingWebsite(pill) {
  const url = pill.getAttribute('data-ping-url');
  if (!url) return;
  pill.className = 'status-pill';
  pill.lastElementChild.textContent = 'Checking…';

  const start = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: controller.signal });
    const ms = Math.round(performance.now() - start);
    pill.className = 'status-pill online';
    pill.lastElementChild.textContent = `Reachable · ${ms} ms`;
  } catch {
    pill.className = 'status-pill offline';
    pill.lastElementChild.textContent = 'Unreachable from here';
  } finally {
    clearTimeout(timer);
  }
}

function checkAllWebsites() {
  document.querySelectorAll('[data-ping-url]').forEach((el) => {
    pingWebsite(el);
  });
}

function render(data) {
  document.getElementById('websites-grid').innerHTML = data.officialWebsites
    .map((item) => createCard(item, true))
    .join('');
  document.getElementById('downloads-grid').innerHTML = data.officialDownloads
    .map((item) => createCard(item, false))
    .join('');
  document.getElementById('community-grid').innerHTML = data.officialCommunity
    .map((item) => createCard(item, false))
    .join('');

  if (data.updatedAt) {
    document.getElementById('updated-at').textContent = data.updatedAt;
  }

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
      result.innerHTML = '<strong>Invalid link.</strong> Enter a domain or full URL like <code>youkata-app.github.io</code>.';
      return;
    }

    const match = findOfficialMatch(parsed, data);
    if (match) {
      result.className = 'checker-result verified';
      result.innerHTML = `<strong>Verified official ${esc(match.kind)}.</strong> <code>${esc(displayTarget(match))}</code> belongs to Youkata.`;
    } else {
      result.className = 'checker-result unverified';
      result.innerHTML = `<strong>Not recognized as an official Youkata link.</strong> Be careful — do not download installers or sign in on <code>${esc(parsed.host)}</code>.`;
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
    document.getElementById('websites-grid').innerHTML =
      '<p class="card-desc">Could not load domains.json. Visit <a href="https://youkata-app.github.io">youkata-app.github.io</a>.</p>';
  }
}

init();
