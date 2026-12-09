# Changelog

![Latest Version](https://img.shields.io/badge/latest-v1.2.0-8299ff?style=flat-square)

All notable changes to **VELO** are documented here.

> [!TIP]
> **What's new in v1.2.0:** Multi-Page Browser Workspace (`/_velo/app`) with tab management, live loading bar, private in-app history, Peter Lowe's ~3,500-domain ad & tracker blocklist, and DuckDuckGo disambiguation fixes.

## v1.1.0 — December 8, 2026 *(Major Feature Update)*

### Added
- **Multi-Page Browser Workspace (`/_velo/app`):** Added a full browser tab strip allowing multiple simultaneous pages, tab switching without reload, and an integrated navigation bar with Back, Forward, Reload, and an Omnibox.
- **Top Loading Progress Bar:** Added a responsive visual loading bar beneath the workspace navigation row to indicate iframe document transfer and render progress.
- **In-App Browsing History:** Added a private history viewer (`velo://history`) accessible via the 3-dot menu (`⋮`). History is stored strictly inside local VELO storage and never leaks to Chrome OS or host browser history.
- **Peter Lowe Adblock List Integration:** Upgraded `server/adblock.js` to automatically fetch and cache Peter Lowe's ~3,500+ ad and tracker domains at startup with daily background refresh and an offline built-in fallback.
- **Workspace Navigation & Menu:** Added a 3-dot menu (`⋮`) with shortcuts for *Return to home*, *History*, *Settings*, *News*, and *Clear data*, plus keyboard shortcuts (`Alt+T`, `Alt+W`, `Alt+L`, `Alt+H`).
- **Internal Tab Routing:** Wrapped link navigation and `window.open` so `target="_blank"` clicks spawn new tabs inside the VELO workspace rather than escaping into the host browser.
- **Adblock Unit Tests:** Added `server/test/adblock.test.js` covering domain parsing, subdomain matching, and fallback resilience.

### Changed
- **Bearer Authorization Preservation:** Modified `stripClientIdentityHeaders` to strip only `Basic` proxy credentials, allowing upstream API bearer tokens to reach target endpoints.
- **Frame Headers Stripping:** Cleaned `X-Frame-Options` and CSP `frame-ancestors` from proxied HTML responses to allow cross-origin targets to render within the workspace iframe.

### Fixed
- **DuckDuckGo Disambiguation Dropped Parameters:** Fixed a bug where URL queries containing parentheses (such as `q=scratch` with `wpa=Scratch_(programming_language)`) had trailing parameters like `&wrap=1` cut off during `__proxy_cookies_to` 307 redirects.
- **History Duplicate Flood:** Normalized search queries in `workspace.js` so rapid client-side URL updates (like DuckDuckGo appending `&ia=web` or swapping spaces for `+`) update the existing record rather than creating duplicate history entries.

---

## v1.0.5 — December 4, 2026

### Added
- **Built-in Ad & Tracker Blocker:** Added `server/adblock.js` with an ON/OFF toggle switch right on the launcher homepage.
- **Tab Disguise (Cloak Mode):** Added a homepage toggle switch and preset picker (**Google Classroom**, **Google Drive**, and **Canvas**) using CSP-safe inline SVG Data URIs and a `MutationObserver` in `server/navigation-guard.js` to mask tab titles and favicons from browser history.
- **Live Server Health Checker:** Added a real-time `/healthz` status indicator and refresh button on the launcher.
- **Custom Dark-Mode Status & Error Pages:** Replaced plain-text responses with styled VELO cards for `/healthz`, `/`, `401`, `403`, `404`, and `502`, including a live **Ads Blocked** counter.
- **Quick Links & Badges:** Added homepage quick links (**Claude**, **Amazon**, **eBay**, and **Wikipedia**) plus an **Open in GitHub Codespaces** button in `README.md`.
- **Open-Source License:** Added an official AGPL-3.0 `LICENSE` file to the repository.

### Changed
- **Project Rebrand:** Renamed the project and repository from `ProxyBETA` to `VELO`.
- **Passwordless Codespaces Mode:** Removed the extra HTTP Basic password requirement inside GitHub Codespaces (access remains protected by GitHub's private port sign-in).
- **Launcher CORS Origin:** Updated the default `pagesOrigin` to `https://lucasmccheese.github.io`.
- **Pages Deployment Pipeline:** Switched GitHub Pages source to GitHub Actions to eliminate duplicate build collisions.

### Fixed
- **DuckDuckGo Blank Search Results (`serp_hidden`):** Fixed `unblocker` dropping trailing query parameters on `307` `__proxy_cookies_to` redirects, restoring search results for queries with Wikipedia disambiguations/parentheses (such as `scratch`, `python`, and `java`).
- **Escaped Search Recovery:** Added root-relative navigation recovery so JavaScript-driven searches (like secondary DuckDuckGo queries) stay inside `/proxy/` instead of bouncing back to the root page.
- **Upstream Cookie & Stream Crashes:** Patched `Set-Cookie` serialization and added global async error guards so heavy sites like CNN no longer crash the server.
- **Codespaces Host Resolution:** Fixed `host` mapping using `CODESPACE_NAME` + forwarding domain and improved stability for complex pages.
