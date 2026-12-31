# Youkata — Official Domains & Verification Hub

Static zero-build verification portal for [github.com/youkata-app](https://github.com/youkata-app), built for **Netlify** (`youkata.netlify.app`).

## Features

- Interactive URL/domain checker against the exact official allowlist (`domains.json`)
- Live reachability status checks for all official Youkata website mirrors
- Official download mirrors (`github.com/demisenode/rc-store`, `gitlab.com/jitendhull/rc-store`, `git.jitendhull.qzz.io/jitendhull/rc-store`, `github.com/demisenode/developer-builds`)
- Official GitHub organization and Discord server links
- Anti-phishing guidance and Trakt attribution notice
- Machine-readable `domains.json` with CORS enabled

## Updating Trusted Domains

Edit [`domains.json`](domains.json) and push to `main`. Both the web page and the `/domains.json` API update automatically on Netlify.

## Netlify Settings

- **Build command:** *(leave empty)*
- **Publish directory:** `.`
- Configured via [`netlify.toml`](netlify.toml) with strict security headers.
