"use strict";

const { CLOAK_PRESETS } = require("./navigation-guard");

function renderWorkspacePage({
  proxyOrigin,
  launcherUrl,
  adblockEnabled,
  cloakPreset,
  blockedCount,
  domainCount = 0,
  blocklistSource = "Built-in list",
  environmentMode,
  authMode,
}) {
  const initialData = JSON.stringify({
    origin: proxyOrigin,
    launcherUrl,
    adblockEnabled,
    cloakPreset,
    blockedCount,
    domainCount,
    blocklistSource,
    environmentMode,
    authMode,
    presets: CLOAK_PRESETS,
  }).replaceAll("<", "\\u003c");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#10131c">
  <title>VELO Browser</title>
  <style>
    :root {
      color-scheme: dark;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      --bg: #10131c;
      --surface: #171b28;
      --surface-2: #0e111a;
      --surface-hover: #202638;
      --border: #39425a;
      --text: #f5f7ff;
      --muted: #98a2bd;
      --accent: #8299ff;
      --accent-hover: #a4b4ff;
      --danger: #f87171;
      --ok: #4ade80;
      --warn: #fbbf24;
    }

    * { box-sizing: border-box; }

    html, body {
      height: 100%;
      margin: 0;
      background: var(--bg);
      color: var(--text);
      overflow: hidden;
    }

    body {
      display: flex;
      flex-direction: column;
    }

    .topbar {
      position: relative;
      flex: 0 0 auto;
      background: #131723;
      border-bottom: 1px solid #ffffff16;
      user-select: none;
      z-index: 20;
    }

    .loading-bar {
      position: absolute;
      left: 0;
      bottom: -1px;
      height: 2.5px;
      width: 0%;
      opacity: 0;
      background: linear-gradient(90deg, #8299ff, #9cf2be);
      box-shadow: 0 0 10px #8299ff88;
      pointer-events: none;
      transition: width 0.22s ease, opacity 0.2s ease;
    }

    .tab-row {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 10px 0;
      min-height: 44px;
    }

    .tab-list {
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .tab-list::-webkit-scrollbar { display: none; }

    .tab {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-width: 110px;
      max-width: 210px;
      height: 36px;
      padding: 0 10px;
      border: 1px solid transparent;
      border-bottom: 0;
      border-radius: 10px 10px 0 0;
      background: #0e111a99;
      color: var(--muted);
      font: inherit;
      font-size: 0.84rem;
      font-weight: 500;
      cursor: pointer;
      flex: 0 1 auto;
    }
    .tab:hover { background: var(--surface-hover); color: var(--text); }
    .tab.active {
      background: var(--surface);
      border-color: #ffffff1a;
      color: var(--text);
      font-weight: 600;
    }

    .tab-badge {
      display: grid;
      place-items: center;
      width: 18px;
      height: 18px;
      flex: 0 0 18px;
      border-radius: 5px;
      background: #232b42;
      color: #a9bbff;
      font-size: 0.7rem;
      font-weight: 700;
    }

    .tab-title {
      min-width: 0;
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-align: left;
    }

    .tab-close {
      display: grid;
      place-items: center;
      width: 18px;
      height: 18px;
      flex: 0 0 18px;
      border: 0;
      border-radius: 5px;
      background: transparent;
      color: var(--muted);
      font-size: 0.95rem;
      line-height: 1;
      cursor: pointer;
      padding: 0;
    }
    .tab-close:hover { background: #ffffff1a; color: var(--text); }

    .new-tab-btn {
      display: grid;
      place-items: center;
      width: 30px;
      height: 30px;
      flex: 0 0 30px;
      border: 1px solid transparent;
      border-radius: 8px;
      background: transparent;
      color: var(--muted);
      font-size: 1.2rem;
      cursor: pointer;
    }
    .new-tab-btn:hover { background: var(--surface-hover); color: var(--text); border-color: var(--border); }

    .nav-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      background: var(--surface);
    }

    .nav-btn {
      display: grid;
      place-items: center;
      width: 34px;
      height: 34px;
      flex: 0 0 34px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface-2);
      color: var(--text);
      font-size: 1rem;
      cursor: pointer;
    }
    .nav-btn:hover:not(:disabled) { border-color: var(--accent); background: var(--surface-hover); }
    .nav-btn:disabled { opacity: 0.4; cursor: default; }

    .omnibox-form {
      display: flex;
      flex: 1;
      min-width: 0;
      gap: 8px;
    }

    .omnibox {
      min-width: 0;
      flex: 1;
      height: 36px;
      padding: 0 14px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface-2);
      color: var(--text);
      font: inherit;
      font-size: 0.9rem;
      outline: none;
    }
    .omnibox:focus { border-color: var(--accent); box-shadow: 0 0 0 3px #7891ff2e; }

    .menu-wrap { position: relative; }

    .menu-dropdown {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      width: 220px;
      padding: 6px;
      border: 1px solid var(--border);
      border-radius: 14px;
      background: #171b28fa;
      box-shadow: 0 18px 50px #0009;
      z-index: 50;
      display: grid;
      gap: 2px;
    }
    .menu-dropdown[hidden] { display: none; }

    .menu-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 10px 12px;
      border: 0;
      border-radius: 9px;
      background: transparent;
      color: var(--text);
      font: inherit;
      font-size: 0.88rem;
      font-weight: 500;
      text-align: left;
      cursor: pointer;
    }
    .menu-item:hover { background: var(--surface-hover); }
    .menu-item.danger { color: #ffb7b7; }
    .menu-item.danger:hover { background: #4a1e25; color: #ffd4d4; }
    .menu-sep { height: 1px; margin: 4px 6px; background: #ffffff14; }

    .viewport {
      position: relative;
      flex: 1 1 auto;
      min-height: 0;
      background: var(--bg);
    }

    .tab-panel {
      position: absolute;
      inset: 0;
      display: none;
      flex-direction: column;
    }
    .tab-panel.active { display: flex; }

    .tab-frame {
      width: 100%;
      height: 100%;
      border: 0;
      background: #fff;
    }

    .internal-page {
      flex: 1;
      overflow-y: auto;
      display: grid;
      place-items: center;
      padding: 24px;
      background: radial-gradient(ellipse at 50% 30%, #202c4a 0, #10131c 60%);
    }

    .card {
      width: min(100%, 660px);
      padding: clamp(24px, 5vw, 44px);
      border: 1px solid #ffffff1a;
      border-radius: 24px;
      background: #171b28ef;
      box-shadow: 0 24px 80px #0006;
    }

    .eyebrow {
      margin: 0 0 10px;
      color: #92a9ff;
      font-size: 0.9rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }

    .card h1 {
      margin: 0;
      font-size: clamp(1.6rem, 5vw, 2.4rem);
      letter-spacing: -0.04em;
    }

    .lead {
      margin: 10px 0 24px;
      color: #b7bfd3;
      line-height: 1.6;
    }

    .search-form {
      display: flex;
      gap: 10px;
    }

    .field-input {
      min-width: 0;
      flex: 1;
      padding: 13px 15px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface-2);
      color: var(--text);
      font: inherit;
      outline: none;
    }
    .field-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px #7891ff2e; }

    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 46px;
      padding: 0 18px;
      border: 0;
      border-radius: 12px;
      background: var(--accent);
      color: #10131c;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
      text-decoration: none;
      white-space: nowrap;
    }
    .btn:hover { background: var(--accent-hover); }
    .btn-secondary {
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text);
    }
    .btn-secondary:hover { border-color: var(--accent); background: var(--surface-hover); }
    .btn-danger {
      border: 1px solid #7f2f38;
      background: #2b1418;
      color: #ffb7b7;
    }
    .btn-danger:hover { background: #441d24; border-color: var(--danger); }

    .quick-links { margin-top: 24px; }
    .quick-links h2 { margin: 0 0 12px; color: #c6cce0; font-size: 0.92rem; }
    .preset-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .preset {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 58px;
      padding: 10px 14px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface-2);
      color: var(--text);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
    }
    .preset:hover { border-color: var(--accent); background: var(--surface-hover); }
    .preset-icon {
      display: grid;
      width: 30px;
      height: 30px;
      flex: 0 0 30px;
      place-items: center;
      border-radius: 8px;
      background: #232a3d;
      font-weight: 800;
    }
    .preset-icon.claude { background: #3a2b20; color: #ffc98f; }
    .preset-icon.amazon { color: #ffbd69; }
    .preset-icon.wikipedia { color: #d7dbea; }
    .preset-icon.ebay { display: flex; gap: 0; background: transparent; font-size: 1rem; letter-spacing: -0.08em; }
    .preset-icon.ebay span:nth-child(1) { color: #e53238; }
    .preset-icon.ebay span:nth-child(2) { color: #0064d2; }
    .preset-icon.ebay span:nth-child(3) { color: #f5af02; }
    .preset-icon.ebay span:nth-child(4) { color: #86b817; }

    .setting-list { display: grid; gap: 12px; }
    .toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface-2);
      cursor: pointer;
    }
    .toggle-text { display: grid; gap: 3px; }
    .toggle-title { font-size: 0.94rem; font-weight: 600; }
    .toggle-sub { font-size: 0.8rem; color: var(--muted); }

    .switch {
      position: relative;
      display: inline-flex;
      width: 44px;
      height: 24px;
      flex: 0 0 44px;
    }
    .switch input { position: absolute; inset: 0; opacity: 0; margin: 0; cursor: pointer; }
    .slider {
      width: 100%;
      height: 100%;
      border-radius: 999px;
      background: #2b3246;
      border: 1px solid var(--border);
      transition: background 0.18s ease, border-color 0.18s ease;
    }
    .slider::after {
      content: "";
      position: absolute;
      top: 3px;
      left: 3px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #c6cce0;
      transition: transform 0.18s ease;
    }
    .switch input:checked + .slider { background: var(--accent); border-color: var(--accent); }
    .switch input:checked + .slider::after { transform: translateX(20px); background: #10131c; }

    .sub-box {
      padding: 12px 14px;
      border: 1px solid #283044;
      border-radius: 12px;
      background: #121624;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .sub-box[hidden] { display: none; }

    .select {
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: 8px;
      color: var(--text);
      padding: 7px 10px;
      font: inherit;
      font-size: 0.86rem;
      font-weight: 600;
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-top: 16px;
    }
    .stat-box {
      padding: 12px 14px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface-2);
    }
    .stat-label { display: block; color: var(--muted); font-size: 0.74rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; }
    .stat-value { display: block; margin-top: 4px; font-size: 0.92rem; font-weight: 600; word-break: break-word; }

    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border: 1px solid var(--border);
      border-radius: 999px;
      background: var(--surface-2);
      font-size: 0.78rem;
      font-weight: 600;
      color: #b7bfd3;
    }
    .status-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); }
    .status-pill[data-state="online"] { border-color: #2f7a4d; color: #9cf2be; }
    .status-pill[data-state="online"] .status-dot { background: var(--ok); }
    .status-pill[data-state="offline"] { border-color: #7f2f38; color: #ffb7b7; }
    .status-pill[data-state="offline"] .status-dot { background: var(--danger); }
    .status-pill[data-state="checking"] .status-dot { background: var(--accent); }

    .news-list, .history-list { display: grid; gap: 10px; }
    .news-item {
      padding: 16px;
      border: 1px solid var(--border);
      border-radius: 14px;
      background: var(--surface-2);
    }
    .news-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
    }
    .news-tag {
      padding: 2px 8px;
      border-radius: 999px;
      background: #232b42;
      color: #a9bbff;
      font-size: 0.74rem;
      font-weight: 700;
    }
    .news-item h3 { margin: 0; font-size: 1rem; }
    .news-item p { margin: 6px 0 0; color: #b7bfd3; font-size: 0.88rem; line-height: 1.55; }

    .history-toolbar {
      display: flex;
      gap: 10px;
      margin-bottom: 14px;
      flex-wrap: wrap;
    }
    .history-list {
      max-height: 420px;
      overflow-y: auto;
      padding-right: 2px;
    }
    .history-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface-2);
    }
    .history-row:hover { border-color: #556387; }
    .history-open {
      min-width: 0;
      flex: 1;
      border: 0;
      padding: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
      display: grid;
      gap: 2px;
    }
    .history-title {
      font-size: 0.9rem;
      font-weight: 600;
      color: var(--text);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .history-url {
      font-size: 0.78rem;
      color: var(--muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .history-time {
      flex: 0 0 auto;
      font-size: 0.75rem;
      color: var(--muted);
    }
    .history-del {
      display: grid;
      place-items: center;
      width: 26px;
      height: 26px;
      flex: 0 0 26px;
      border: 1px solid transparent;
      border-radius: 7px;
      background: transparent;
      color: var(--muted);
      font-size: 1rem;
      cursor: pointer;
    }
    .history-del:hover { background: #ffffff14; color: var(--text); border-color: var(--border); }
    .empty-note {
      padding: 24px;
      border: 1px dashed var(--border);
      border-radius: 12px;
      text-align: center;
      color: var(--muted);
      font-size: 0.9rem;
    }

    .msg-error { min-height: 1.3em; margin: 10px 2px 0; color: #ffb7b7; font-size: 0.88rem; }

    .toast {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      padding: 10px 16px;
      border: 1px solid var(--border);
      border-radius: 999px;
      background: #171b28f5;
      color: var(--text);
      font-size: 0.86rem;
      font-weight: 600;
      box-shadow: 0 12px 32px #0008;
      z-index: 80;
    }
    .toast[hidden] { display: none; }

    @media (max-width: 560px) {
      .search-form, .history-toolbar { flex-direction: column; }
      .preset-grid, .stats-grid { grid-template-columns: 1fr; }
      .tab { min-width: 90px; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="tab-row">
      <div id="tab-list" class="tab-list" role="tablist" aria-label="Open pages"></div>
      <button id="new-tab-btn" class="new-tab-btn" type="button" title="New tab (Alt+T)" aria-label="New tab">+</button>
    </div>
    <div class="nav-row">
      <button id="back-btn" class="nav-btn" type="button" title="Back" aria-label="Back">&#8592;</button>
      <button id="forward-btn" class="nav-btn" type="button" title="Forward" aria-label="Forward">&#8594;</button>
      <button id="reload-btn" class="nav-btn" type="button" title="Reload" aria-label="Reload">&#x21bb;</button>
      <form id="omnibox-form" class="omnibox-form" role="search">
        <input id="omnibox" class="omnibox" type="text" placeholder="Search DuckDuckGo or enter a URL..." aria-label="Address or search" autocomplete="off">
      </form>
      <div class="menu-wrap">
        <button id="menu-btn" class="nav-btn" type="button" title="Menu" aria-label="Menu" aria-haspopup="menu" aria-expanded="false">&#8942;</button>
        <div id="menu-dropdown" class="menu-dropdown" role="menu" hidden>
          <button class="menu-item" type="button" role="menuitem" data-action="home">Return to home</button>
          <button class="menu-item" type="button" role="menuitem" data-action="history">History</button>
          <button class="menu-item" type="button" role="menuitem" data-action="settings">Settings</button>
          <button class="menu-item" type="button" role="menuitem" data-action="news">News</button>
          <div class="menu-sep"></div>
          <button class="menu-item danger" type="button" role="menuitem" data-action="clear-data">Clear data</button>
          <button class="menu-item" type="button" role="menuitem" data-action="sleep" style="color:#ffd98a">Put server to sleep</button>
        </div>
      </div>
    </div>
    <div id="loading-bar" class="loading-bar" aria-hidden="true"></div>
  </header>

  <main id="viewport" class="viewport"></main>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div>

  <script>
  (() => {
    const INITIAL = ${initialData};
    const PREFIX = "/proxy/";
    const SESSION_KEY = "veloWorkspaceTabs";
    const VISITED_KEY = "veloVisitedOrigins";
    const HISTORY_KEY = "veloHistory";
    const MAX_HISTORY = 200;

    const tabListEl = document.querySelector("#tab-list");
    const newTabBtn = document.querySelector("#new-tab-btn");
    const backBtn = document.querySelector("#back-btn");
    const forwardBtn = document.querySelector("#forward-btn");
    const reloadBtn = document.querySelector("#reload-btn");
    const omniboxForm = document.querySelector("#omnibox-form");
    const omniboxInput = document.querySelector("#omnibox");
    const menuBtn = document.querySelector("#menu-btn");
    const menuDropdown = document.querySelector("#menu-dropdown");
    const viewportEl = document.querySelector("#viewport");
    const loadingBarEl = document.querySelector("#loading-bar");
    const toastEl = document.querySelector("#toast");

    let state = {
      adblockEnabled: Boolean(INITIAL.adblockEnabled),
      cloakPreset: INITIAL.cloakPreset || "",
      blockedCount: Number(INITIAL.blockedCount || 0),
      domainCount: Number(INITIAL.domainCount || 0),
      blocklistSource: INITIAL.blocklistSource || "Built-in list",
    };

    let tabs = [];
    let activeTabId = null;
    let tabCounter = 0;
    let toastTimer = null;

    function showToast(text) {
      toastEl.textContent = text;
      toastEl.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2400);
    }

    function setCookie(name, value, maxAgeSeconds) {
      let str = name + "=" + encodeURIComponent(value) + "; Path=/; SameSite=Lax";
      if (typeof maxAgeSeconds === "number") {
        str += "; Max-Age=" + maxAgeSeconds;
      }
      document.cookie = str;
    }

    function applyShellCloak() {
      const preset = state.cloakPreset && INITIAL.presets[state.cloakPreset]
        ? INITIAL.presets[state.cloakPreset]
        : null;

      const targetTitle = preset ? preset.title : "VELO Browser";
      if (document.title !== targetTitle) {
        document.title = targetTitle;
      }

      const existing = document.querySelectorAll('link[rel*="icon"]');
      if (!preset) {
        existing.forEach((el) => el.remove());
        return;
      }

      let found = false;
      existing.forEach((el) => {
        if (el.getAttribute("href") === preset.icon) {
          found = true;
        } else {
          el.remove();
        }
      });

      if (!found && document.head) {
        const link = document.createElement("link");
        link.rel = "icon";
        link.type = "image/svg+xml";
        link.href = preset.icon;
        document.head.appendChild(link);
      }
    }

    function updateLoadingBar() {
      const active = tabs.find((t) => t.id === activeTabId);
      if (!active || !active.loading) {
        loadingBarEl.style.opacity = "0";
        loadingBarEl.style.width = active && active.progress === 100 ? "100%" : "0%";
        return;
      }
      loadingBarEl.style.opacity = "1";
      loadingBarEl.style.width = active.progress + "%";
    }

    function clearTabLoadingTimers(tab) {
      if (tab.loadingTimer) {
        clearInterval(tab.loadingTimer);
        tab.loadingTimer = null;
      }
      if (tab.loadingTimeout) {
        clearTimeout(tab.loadingTimeout);
        tab.loadingTimeout = null;
      }
      if (tab.fadeTimeout) {
        clearTimeout(tab.fadeTimeout);
        tab.fadeTimeout = null;
      }
    }

    function startLoading(tab) {
      clearTabLoadingTimers(tab);
      tab.loading = true;
      tab.progress = 18;
      if (tab.id === activeTabId) updateLoadingBar();

      tab.loadingTimer = setInterval(() => {
        if (!tab.loading) return;
        const step = tab.progress < 55 ? 9 : (tab.progress < 82 ? 4 : 1.2);
        tab.progress = Math.min(88, tab.progress + step);
        if (tab.id === activeTabId) updateLoadingBar();
      }, 220);

      tab.loadingTimeout = setTimeout(() => {
        finishLoading(tab);
      }, 15000);
    }

    function finishLoading(tab) {
      clearTabLoadingTimers(tab);
      if (!tab.loading && tab.progress === 0) return;
      tab.progress = 100;
      if (tab.id === activeTabId) {
        loadingBarEl.style.opacity = "1";
        loadingBarEl.style.width = "100%";
      }
      tab.fadeTimeout = setTimeout(() => {
        tab.loading = false;
        tab.progress = 0;
        if (tab.id === activeTabId) updateLoadingBar();
      }, 220);
    }

    function loadHistory() {
      try {
        const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }

    function saveHistory(list) {
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)));
      } catch {
        // Ignore storage errors
      }
    }

    function recordHistory(url, title) {
      if (!url || (!url.startsWith("http://") && !url.startsWith("https://"))) return;
      const cleanTitle = (title || "").trim() || url;
      const list = loadHistory();
      if (list.length > 0 && list[0].url === url) {
        list[0].title = cleanTitle;
        list[0].visitedAt = Date.now();
      } else {
        list.unshift({ url, title: cleanTitle, visitedAt: Date.now() });
      }
      saveHistory(list);

      const historyTab = tabs.find((t) => t.kind === "history");
      if (historyTab && historyTab.id === activeTabId) {
        renderHistoryList(historyTab);
      }
    }

    function getDestination(raw) {
      const value = (raw || "").trim();
      if (!value) return null;
      try {
        if (/^https?:\\/\\//i.test(value)) {
          const url = new URL(value);
          if (url.username || url.password) return null;
          return (url.protocol === "http:" || url.protocol === "https:") ? url.href : null;
        }
        if (/^[a-z][a-z\\d+.-]*:/i.test(value) || /\\s/.test(value)) return null;
        const url = new URL("https://" + value);
        if (url.username || url.password) return null;
        const isAddr = url.hostname === "localhost"
          || url.hostname.includes(".")
          || /^[\\da-f:.]+$/i.test(url.hostname);
        return isAddr ? url.href : null;
      } catch {
        return null;
      }
    }

    function resolveInputToUrl(raw) {
      const value = (raw || "").trim();
      if (!value) return null;
      return getDestination(value) || ("https://duckduckgo.com/?q=" + encodeURIComponent(value));
    }

    function getProxyOrigin(raw) {
      try {
        const url = new URL((raw || "").trim());
        const isLocal = url.hostname === "localhost" && url.protocol === "http:";
        if ((!isLocal && url.protocol !== "https:")
          || url.username
          || url.password
          || url.pathname !== "/"
          || url.search
          || url.hash) return null;
        return url.origin;
      } catch {
        return null;
      }
    }

    function recordVisitedOrigin(targetUrl) {
      try {
        const origin = new URL(targetUrl).origin;
        const raw = localStorage.getItem(VISITED_KEY);
        const list = raw ? JSON.parse(raw) : [];
        if (Array.isArray(list) && !list.includes(origin)) {
          list.push(origin);
          localStorage.setItem(VISITED_KEY, JSON.stringify(list));
        }
      } catch {
        // Ignore storage errors
      }
    }

    function saveSession() {
      try {
        const serialized = tabs.map((t) => ({ kind: t.kind, url: t.url || "" }));
        const activeIndex = Math.max(0, tabs.findIndex((t) => t.id === activeTabId));
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({ tabs: serialized, activeIndex }));
      } catch {
        // Ignore storage errors
      }
    }

    function getBadgeText(tab) {
      if (tab.kind === "newtab") return "+";
      if (tab.kind === "home") return "H";
      if (tab.kind === "history") return "Y";
      if (tab.kind === "settings") return "S";
      if (tab.kind === "news") return "N";
      try {
        const host = new URL(tab.url).hostname.replace(/^www\\./, "");
        return (host[0] || "W").toUpperCase();
      } catch {
        return "W";
      }
    }

    function updateTabHeader(tab) {
      tab.badgeEl.textContent = getBadgeText(tab);
      tab.titleEl.textContent = tab.title;
      tab.tabBtn.title = tab.title;
    }

    function updateNavControls() {
      const active = tabs.find((t) => t.id === activeTabId);
      if (!active) return;

      const isProxy = active.kind === "proxy";
      backBtn.disabled = !isProxy;
      forwardBtn.disabled = !isProxy;

      if (isProxy) {
        omniboxInput.value = active.url || "";
      } else if (active.kind === "newtab") {
        omniboxInput.value = "";
      } else {
        omniboxInput.value = "velo://" + active.kind;
      }
    }

    function switchTab(id) {
      activeTabId = id;
      for (const t of tabs) {
        const isActive = t.id === id;
        t.tabBtn.classList.toggle("active", isActive);
        t.tabBtn.setAttribute("aria-selected", isActive ? "true" : "false");
        t.panelEl.classList.toggle("active", isActive);
      }
      updateNavControls();
      updateLoadingBar();
      saveSession();

      const active = tabs.find((t) => t.id === id);
      if (active && active.kind === "settings") {
        refreshStats(active);
      } else if (active && active.kind === "history") {
        renderHistoryList(active);
      } else if (active && active.kind === "newtab") {
        const inp = active.panelEl.querySelector(".newtab-input");
        if (inp) setTimeout(() => inp.focus(), 0);
      }
    }

    function closeTab(id) {
      const idx = tabs.findIndex((t) => t.id === id);
      if (idx === -1) return;
      const [removed] = tabs.splice(idx, 1);
      clearTabLoadingTimers(removed);
      removed.tabBtn.remove();
      removed.panelEl.remove();

      if (tabs.length === 0) {
        createTab("newtab");
        return;
      }

      if (activeTabId === id) {
        const nextTab = tabs[Math.min(idx, tabs.length - 1)];
        switchTab(nextTab.id);
      } else {
        saveSession();
      }
    }

    function syncTabFromIframe(tab) {
      if (!tab.iframe) return;
      try {
        const win = tab.iframe.contentWindow;
        const path = win.location.pathname + win.location.search;
        if (path.startsWith(PREFIX)) {
          tab.url = path.slice(PREFIX.length);
          recordVisitedOrigin(tab.url);
        }
        const docTitle = tab.iframe.contentDocument && tab.iframe.contentDocument.title;
        if (docTitle) {
          tab.title = docTitle;
        } else if (tab.url) {
          tab.title = new URL(tab.url).hostname;
        }
        updateTabHeader(tab);
        if (tab.url) {
          recordHistory(tab.url, tab.title);
        }
        if (tab.id === activeTabId) {
          updateNavControls();
        }
        saveSession();
      } catch {
        // Ignore cross-origin or transient load reads
      }
    }

    function navigateTabToProxy(tab, destinationUrl) {
      tab.kind = "proxy";
      tab.url = destinationUrl;
      try {
        tab.title = new URL(destinationUrl).hostname;
      } catch {
        tab.title = destinationUrl;
      }
      recordVisitedOrigin(destinationUrl);
      recordHistory(destinationUrl, tab.title);

      if (!tab.iframe) {
        tab.panelEl.innerHTML = "";
        const iframe = document.createElement("iframe");
        iframe.className = "tab-frame";
        iframe.setAttribute(
          "sandbox",
          "allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads"
        );
        iframe.setAttribute("referrerpolicy", "same-origin");
        iframe.addEventListener("load", () => {
          finishLoading(tab);
          syncTabFromIframe(tab);
        });
        tab.iframe = iframe;
        tab.panelEl.appendChild(iframe);
      }

      startLoading(tab);
      tab.iframe.src = PREFIX + destinationUrl;
      updateTabHeader(tab);
      if (tab.id === activeTabId) {
        updateNavControls();
      }
      saveSession();
    }

    function renderNewTabPanel(tab) {
      const wrap = document.createElement("div");
      wrap.className = "internal-page";
      wrap.innerHTML =
        '<div class="card">' +
          '<p class="eyebrow">VELO</p>' +
          '<h1>New Tab</h1>' +
          '<p class="lead">Enter a website address to browse through your proxy, or search DuckDuckGo.</p>' +
          '<form class="search-form" role="search">' +
            '<input class="field-input newtab-input" type="text" placeholder="A website or a search..." autocomplete="off">' +
            '<button class="btn" type="submit">Go</button>' +
          '</form>' +
          '<p class="msg-error" role="status"></p>' +
          '<div class="quick-links">' +
            '<h2>Quick links</h2>' +
            '<div class="preset-grid">' +
              '<button class="preset" type="button" data-dest="https://claude.ai/"><span class="preset-icon claude">C</span><span>Claude</span></button>' +
              '<button class="preset" type="button" data-dest="https://www.amazon.com/"><span class="preset-icon amazon">a</span><span>Amazon</span></button>' +
              '<button class="preset" type="button" data-dest="https://www.ebay.com/"><span class="preset-icon ebay"><span>e</span><span>b</span><span>a</span><span>y</span></span><span>eBay</span></button>' +
              '<button class="preset" type="button" data-dest="https://www.wikipedia.org/"><span class="preset-icon wikipedia">W</span><span>Wikipedia</span></button>' +
            '</div>' +
          '</div>' +
        '</div>';

      const form = wrap.querySelector("form");
      const input = wrap.querySelector(".newtab-input");
      const errEl = wrap.querySelector(".msg-error");

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const dest = resolveInputToUrl(input.value);
        if (!dest) {
          errEl.textContent = "Enter a website address or search terms.";
          input.focus();
          return;
        }
        errEl.textContent = "";
        navigateTabToProxy(tab, dest);
      });

      wrap.querySelectorAll(".preset").forEach((btn) => {
        btn.addEventListener("click", () => {
          navigateTabToProxy(tab, btn.dataset.dest);
        });
      });

      tab.panelEl.innerHTML = "";
      tab.panelEl.appendChild(wrap);
    }

    function renderHomePanel(tab) {
      const wrap = document.createElement("div");
      wrap.className = "internal-page";
      wrap.innerHTML =
        '<div class="card">' +
          '<p class="eyebrow">VELO Home</p>' +
          '<h1>Connected Proxy</h1>' +
          '<p class="lead">Verify your proxy server below or enter another server URL, then launch a new tab in the multipage workspace.</p>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;flex-wrap:wrap">' +
            '<label for="home-origin" style="font-size:0.9rem;font-weight:600;color:#c6cce0">Proxy server</label>' +
            '<span id="home-status" class="status-pill" data-state="checking"><span class="status-dot"></span><span id="home-status-text">Checking...</span></span>' +
          '</div>' +
          '<form id="home-form" class="search-form">' +
            '<input id="home-origin" class="field-input" type="url" placeholder="https://proxy.example.com" required>' +
            '<button class="btn" type="submit">Launch Proxy</button>' +
          '</form>' +
          '<p id="home-err" class="msg-error" role="status"></p>' +
          '<div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap">' +
            '<button id="home-recheck" class="btn btn-secondary" type="button">Recheck Status</button>' +
            '<a class="btn btn-secondary" href="' + INITIAL.launcherUrl + '">Open Pages Launcher</a>' +
          '</div>' +
        '</div>';

      const form = wrap.querySelector("#home-form");
      const input = wrap.querySelector("#home-origin");
      const statusPill = wrap.querySelector("#home-status");
      const statusText = wrap.querySelector("#home-status-text");
      const errEl = wrap.querySelector("#home-err");
      const recheckBtn = wrap.querySelector("#home-recheck");

      input.value = window.location.origin;

      async function checkServer() {
        const origin = getProxyOrigin(input.value);
        if (!origin) {
          statusPill.dataset.state = "offline";
          statusText.textContent = "Invalid URL";
          return;
        }
        statusPill.dataset.state = "checking";
        statusText.textContent = "Checking...";
        try {
          const res = await fetch(origin + "/healthz", { cache: "no-store" });
          if (res.ok && (await res.text()).trim().toLowerCase() === "ok") {
            statusPill.dataset.state = "online";
            statusText.textContent = "Online";
          } else {
            statusPill.dataset.state = "offline";
            statusText.textContent = "Offline (" + res.status + ")";
          }
        } catch {
          statusPill.dataset.state = "offline";
          statusText.textContent = "Unreachable";
        }
      }

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const origin = getProxyOrigin(input.value);
        if (!origin) {
          errEl.textContent = "Enter a valid HTTPS proxy server URL.";
          input.focus();
          return;
        }
        errEl.textContent = "";
        if (origin === window.location.origin) {
          createTab("newtab");
        } else {
          window.location.assign(origin + "/_velo/app");
        }
      });

      recheckBtn.addEventListener("click", checkServer);
      input.addEventListener("change", checkServer);

      tab.panelEl.innerHTML = "";
      tab.panelEl.appendChild(wrap);
      checkServer();
    }

    function formatHistoryTime(ts) {
      try {
        return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      } catch {
        return "";
      }
    }

    function renderHistoryList(tab) {
      const listEl = tab.panelEl.querySelector("#history-list");
      const searchEl = tab.panelEl.querySelector("#history-search");
      if (!listEl) return;

      const filter = (searchEl ? searchEl.value : "").trim().toLowerCase();
      const items = loadHistory();
      const filtered = filter
        ? items.filter((item) =>
            (item.title || "").toLowerCase().includes(filter) ||
            (item.url || "").toLowerCase().includes(filter)
          )
        : items;

      listEl.innerHTML = "";
      if (filtered.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-note";
        empty.textContent = filter ? "No matching history entries." : "No browsing history yet.";
        listEl.appendChild(empty);
        return;
      }

      for (const item of filtered) {
        const row = document.createElement("div");
        row.className = "history-row";

        const openBtn = document.createElement("button");
        openBtn.className = "history-open";
        openBtn.type = "button";

        const titleEl = document.createElement("span");
        titleEl.className = "history-title";
        titleEl.textContent = item.title || item.url;

        const urlEl = document.createElement("span");
        urlEl.className = "history-url";
        urlEl.textContent = item.url;

        openBtn.appendChild(titleEl);
        openBtn.appendChild(urlEl);
        openBtn.addEventListener("click", () => {
          createTab("proxy", item.url);
        });

        const timeEl = document.createElement("span");
        timeEl.className = "history-time";
        timeEl.textContent = formatHistoryTime(item.visitedAt);

        const delBtn = document.createElement("button");
        delBtn.className = "history-del";
        delBtn.type = "button";
        delBtn.title = "Remove entry";
        delBtn.setAttribute("aria-label", "Remove entry");
        delBtn.textContent = "\u00d7";
        delBtn.addEventListener("click", () => {
          const next = loadHistory().filter((x) => !(x.url === item.url && x.visitedAt === item.visitedAt));
          saveHistory(next);
          renderHistoryList(tab);
        });

        row.appendChild(openBtn);
        row.appendChild(timeEl);
        row.appendChild(delBtn);
        listEl.appendChild(row);
      }
    }

    function renderHistoryPanel(tab) {
      const wrap = document.createElement("div");
      wrap.className = "internal-page";
      wrap.innerHTML =
        '<div class="card">' +
          '<p class="eyebrow">VELO History</p>' +
          '<h1>Browsing History</h1>' +
          '<p class="lead">Stored locally inside VELO only (never written to Chrome OS history).</p>' +
          '<div class="history-toolbar">' +
            '<input id="history-search" class="field-input" type="search" placeholder="Filter history by title or URL...">' +
            '<button id="history-clear-btn" class="btn btn-danger" type="button">Clear History</button>' +
          '</div>' +
          '<div id="history-list" class="history-list"></div>' +
        '</div>';

      const searchEl = wrap.querySelector("#history-search");
      const clearBtn = wrap.querySelector("#history-clear-btn");

      searchEl.addEventListener("input", () => renderHistoryList(tab));
      clearBtn.addEventListener("click", () => {
        try { localStorage.removeItem(HISTORY_KEY); } catch {}
        renderHistoryList(tab);
        showToast("History cleared");
      });

      tab.panelEl.innerHTML = "";
      tab.panelEl.appendChild(wrap);
      renderHistoryList(tab);
    }

    async function refreshStats(tab) {
      try {
        const res = await fetch("/_velo/stats", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        state.blockedCount = Number(data.blockedCount || 0);
        state.domainCount = Number(data.domainCount || 0);
        state.blocklistSource = data.blocklistSource || state.blocklistSource;

        const countEl = tab.panelEl.querySelector("#settings-blocked-count");
        if (countEl) {
          countEl.textContent = state.blockedCount + " this session";
        }
        const rulesEl = tab.panelEl.querySelector("#settings-adblock-rules");
        if (rulesEl) {
          rulesEl.textContent = state.domainCount + " domains (" + state.blocklistSource + ")";
        }
      } catch {
        // Ignore transient fetch errors
      }
    }

    function renderSettingsPanel(tab) {
      const wrap = document.createElement("div");
      wrap.className = "internal-page";
      wrap.innerHTML =
        '<div class="card">' +
          '<p class="eyebrow">VELO Settings</p>' +
          '<h1>Settings</h1>' +
          '<p class="lead">Changes apply immediately across all open tabs.</p>' +
          '<div class="setting-list">' +
            '<label class="toggle-row">' +
              '<span class="toggle-text">' +
                '<span class="toggle-title">Ad &amp; tracker blocker</span>' +
                '<span class="toggle-sub">Blocks ad networks, trackers, and analytics scripts</span>' +
              '</span>' +
              '<span class="switch"><input id="set-adblock" type="checkbox" role="switch"><span class="slider"></span></span>' +
            '</label>' +
            '<label class="toggle-row">' +
              '<span class="toggle-text">' +
                '<span class="toggle-title">Tab disguise (Cloak mode)</span>' +
                '<span class="toggle-sub">Disguises this outer VELO tab title and icon in Chrome OS</span>' +
              '</span>' +
              '<span class="switch"><input id="set-cloak" type="checkbox" role="switch"><span class="slider"></span></span>' +
            '</label>' +
            '<div id="set-cloak-box" class="sub-box" hidden>' +
              '<span style="font-size:0.86rem;color:#b7bfd3;font-weight:500">Disguise tab as:</span>' +
              '<select id="set-cloak-preset" class="select">' +
                '<option value="classroom">Google Classroom</option>' +
                '<option value="drive">Google Drive</option>' +
                '<option value="canvas">Canvas</option>' +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="stats-grid">' +
            '<div class="stat-box"><span class="stat-label">Proxy Server</span><span class="stat-value">' + window.location.origin + '</span></div>' +
            '<div class="stat-box"><span class="stat-label">Ads Blocked</span><span id="settings-blocked-count" class="stat-value">' + state.blockedCount + ' this session</span></div>' +
            '<div class="stat-box"><span class="stat-label">Blocklist</span><span id="settings-adblock-rules" class="stat-value">' + state.domainCount + ' domains (' + state.blocklistSource + ')</span></div>' +
            '<div class="stat-box"><span class="stat-label">Protection</span><span class="stat-value">' + INITIAL.authMode + '</span></div>' +
          '</div>' +
          '<div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap">' +
            '<button id="set-clear-btn" class="btn btn-danger" type="button">Clear Browsing Data</button>' +
          '</div>' +
        '</div>';

      const adblockInput = wrap.querySelector("#set-adblock");
      const cloakInput = wrap.querySelector("#set-cloak");
      const cloakBox = wrap.querySelector("#set-cloak-box");
      const cloakSelect = wrap.querySelector("#set-cloak-preset");
      const clearBtn = wrap.querySelector("#set-clear-btn");

      adblockInput.checked = state.adblockEnabled;
      cloakInput.checked = Boolean(state.cloakPreset && INITIAL.presets[state.cloakPreset]);
      cloakSelect.value = INITIAL.presets[state.cloakPreset] ? state.cloakPreset : "classroom";
      cloakBox.hidden = !cloakInput.checked;

      adblockInput.addEventListener("change", () => {
        state.adblockEnabled = adblockInput.checked;
        setCookie("proxy_adblock", state.adblockEnabled ? "1" : "0");
        showToast(state.adblockEnabled ? "Ad blocker enabled" : "Ad blocker disabled");
      });

      cloakInput.addEventListener("change", () => {
        cloakBox.hidden = !cloakInput.checked;
        state.cloakPreset = cloakInput.checked ? cloakSelect.value : "";
        setCookie("proxy_cloak", state.cloakPreset);
        applyShellCloak();
        showToast(state.cloakPreset ? "Tab disguise enabled" : "Tab disguise disabled");
      });

      cloakSelect.addEventListener("change", () => {
        if (cloakInput.checked) {
          state.cloakPreset = cloakSelect.value;
          setCookie("proxy_cloak", state.cloakPreset);
          applyShellCloak();
          showToast("Tab disguise updated");
        }
      });

      clearBtn.addEventListener("click", clearAllData);

      tab.panelEl.innerHTML = "";
      tab.panelEl.appendChild(wrap);
      refreshStats(tab);
    }

    function renderNewsPanel(tab) {
      const wrap = document.createElement("div");
      wrap.className = "internal-page";
      wrap.innerHTML =
        '<div class="card">' +
          '<p class="eyebrow">VELO News</p>' +
          '<h1>Updates &amp; Notes</h1>' +
          '<p class="lead">Recent features and proxy notes.</p>' +
          '<div class="news-list">' +
            '<article class="news-item">' +
              '<div class="news-top"><h3>Upgraded Adblocker, History &amp; Loading Bar</h3><span class="news-tag">New</span></div>' +
              '<p>Expanded the adblocker to ~3,500+ domains using Peter Lowe&apos;s tracker list, added a live page loading bar, and added local-only VELO History inside the 3-dot menu.</p>' +
            '</article>' +
            '<article class="news-item">' +
              '<div class="news-top"><h3>Multi-Page Browser Workspace</h3><span class="news-tag">Feature</span></div>' +
              '<p>Open, switch, and close multiple pages from the top tab bar. External links and popups open in new VELO tabs while Chrome OS only sees one disguised tab.</p>' +
            '</article>' +
            '<article class="news-item">' +
              '<div class="news-top"><h3>DuckDuckGo Disambiguation Fix</h3><span class="news-tag">Fix</span></div>' +
              '<p>Fixed blank search results on queries containing parentheses (like Scratch) by preserving trailing query parameters through cookie redirects.</p>' +
            '</article>' +
          '</div>' +
        '</div>';

      tab.panelEl.innerHTML = "";
      tab.panelEl.appendChild(wrap);
    }

    function createTab(kind, url) {
      if (kind === "home" || kind === "history" || kind === "settings" || kind === "news") {
        const existing = tabs.find((t) => t.kind === kind);
        if (existing) {
          switchTab(existing.id);
          return existing;
        }
      }

      tabCounter += 1;
      const id = "tab-" + tabCounter;
      const titles = {
        newtab: "New Tab",
        home: "Home",
        history: "History",
        settings: "Settings",
        news: "News",
        proxy: "Loading...",
      };

      const tabBtn = document.createElement("button");
      tabBtn.className = "tab";
      tabBtn.type = "button";
      tabBtn.setAttribute("role", "tab");

      const badgeEl = document.createElement("span");
      badgeEl.className = "tab-badge";

      const titleEl = document.createElement("span");
      titleEl.className = "tab-title";

      const closeBtn = document.createElement("span");
      closeBtn.className = "tab-close";
      closeBtn.setAttribute("role", "button");
      closeBtn.setAttribute("aria-label", "Close tab");
      closeBtn.textContent = "\u00d7";
      closeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeTab(id);
      });

      tabBtn.appendChild(badgeEl);
      tabBtn.appendChild(titleEl);
      tabBtn.appendChild(closeBtn);

      const panelEl = document.createElement("section");
      panelEl.className = "tab-panel";

      const tab = {
        id,
        kind,
        url: url || "",
        title: titles[kind] || "Tab",
        loading: false,
        progress: 0,
        loadingTimer: null,
        loadingTimeout: null,
        fadeTimeout: null,
        tabBtn,
        badgeEl,
        titleEl,
        panelEl,
        iframe: null,
      };

      tabBtn.addEventListener("click", () => switchTab(id));
      tabListEl.appendChild(tabBtn);
      viewportEl.appendChild(panelEl);
      tabs.push(tab);

      if (kind === "proxy" && url) {
        navigateTabToProxy(tab, url);
      } else if (kind === "home") {
        updateTabHeader(tab);
        renderHomePanel(tab);
      } else if (kind === "history") {
        updateTabHeader(tab);
        renderHistoryPanel(tab);
      } else if (kind === "settings") {
        updateTabHeader(tab);
        renderSettingsPanel(tab);
      } else if (kind === "news") {
        updateTabHeader(tab);
        renderNewsPanel(tab);
      } else {
        updateTabHeader(tab);
        renderNewTabPanel(tab);
      }

      switchTab(id);
      return tab;
    }

    function closeMenu() {
      menuDropdown.hidden = true;
      menuBtn.setAttribute("aria-expanded", "false");
    }

    function expireCookiePath(name, path) {
      document.cookie = name + "=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=" + path + "; SameSite=Lax";
    }

    async function clearAllData() {
      closeMenu();

      try {
        await fetch("/_velo/clear-data", {
          method: "POST",
          credentials: "same-origin",
        });
      } catch {
        // Continue client cleanup even if request fails
      }

      const visited = (() => {
        try {
          const parsed = JSON.parse(localStorage.getItem(VISITED_KEY) || "[]");
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      })();

      for (const tab of tabs) {
        if (tab.iframe) {
          try {
            const raw = tab.iframe.contentDocument && tab.iframe.contentDocument.cookie;
            if (raw) {
              const targetPath = PREFIX + new URL(tab.url).origin + "/";
              for (const part of raw.split(";")) {
                const eq = part.indexOf("=");
                if (eq > 0) {
                  expireCookiePath(part.slice(0, eq).trim(), targetPath);
                }
              }
            }
          } catch {
            // Ignore unreadable iframe cookies
          }
        }
      }

      for (const origin of visited) {
        expireCookiePath("proxy_last_origin", PREFIX + origin + "/");
      }

      try { localStorage.clear(); } catch {}
      try { sessionStorage.clear(); } catch {}

      while (tabs.length) {
        const t = tabs.pop();
        clearTabLoadingTimers(t);
        t.tabBtn.remove();
        t.panelEl.remove();
      }
      activeTabId = null;
      createTab("newtab");
      showToast("Browsing data cleared");
    }
async function sleepServer() {
      if (!confirm("Put the proxy server to sleep? This will stop your Codespace to save monthly hours.")) {
        return;
      }
      closeMenu();
      showToast("Putting server to sleep...");
      try {
        await fetch("/_velo/power/sleep", { method: "POST" });
      } catch {}

      document.body.innerHTML = 
        '<div style="height:100vh;display:grid;place-items:center;background:#10131c;color:#f5f7ff;font-family:system-ui;text-align:center;padding:24px">' +
          '<div style="max-width:480px;padding:36px;border:1px solid #ffffff1a;border-radius:24px;background:#171b28">' +
            '<h1 style="margin:0 0 12px;font-size:2rem;letter-spacing:-0.03em">&#127769; Server is asleep</h1>' +
            '<p style="color:#b7bfd3;line-height:1.6;margin:0 0 24px">Your Codespace has been safely stopped to save your monthly quota. You can close this tab.</p>' +
            '<a href="' + INITIAL.launcherUrl + '" style="display:inline-block;padding:12px 20px;border-radius:12px;background:#8299ff;color:#10131c;font-weight:700;text-decoration:none">Back to Launcher</a>' +
          '</div>' +
        '</div>';
    }
    newTabBtn.addEventListener("click", () => createTab("newtab"));

    backBtn.addEventListener("click", () => {
      const active = tabs.find((t) => t.id === activeTabId);
      if (active && active.iframe) {
        try {
          startLoading(active);
          active.iframe.contentWindow.history.back();
        } catch {}
      }
    });

    forwardBtn.addEventListener("click", () => {
      const active = tabs.find((t) => t.id === activeTabId);
      if (active && active.iframe) {
        try {
          startLoading(active);
          active.iframe.contentWindow.history.forward();
        } catch {}
      }
    });

    reloadBtn.addEventListener("click", () => {
      const active = tabs.find((t) => t.id === activeTabId);
      if (!active) return;
      if (active.iframe) {
        startLoading(active);
        try {
          active.iframe.contentWindow.location.reload();
        } catch {
          if (active.url) active.iframe.src = PREFIX + active.url;
        }
      } else if (active.kind === "home") {
        renderHomePanel(active);
      } else if (active.kind === "history") {
        renderHistoryPanel(active);
      } else if (active.kind === "settings") {
        renderSettingsPanel(active);
      }
    });

    omniboxForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const raw = omniboxInput.value.trim();
      if (!raw) return;
      if (raw === "velo://home") { createTab("home"); return; }
      if (raw === "velo://history") { createTab("history"); return; }
      if (raw === "velo://settings") { createTab("settings"); return; }
      if (raw === "velo://news") { createTab("news"); return; }
      const dest = resolveInputToUrl(raw);
      if (!dest) return;
      const active = tabs.find((t) => t.id === activeTabId) || createTab("newtab");
      navigateTabToProxy(active, dest);
    });

    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = menuDropdown.hidden;
      menuDropdown.hidden = !willOpen;
      menuBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    menuDropdown.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      closeMenu();
      if (action === "home") createTab("home");
      else if (action === "history") createTab("history");
      else if (action === "settings") createTab("settings");
      else if (action === "news") createTab("news");
      else if (action === "clear-data") clearAllData();
      else if (action === "sleep") sleepServer();
    });

    document.addEventListener("click", (e) => {
      if (!menuDropdown.hidden && !e.target.closest(".menu-wrap")) {
        closeMenu();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const key = e.key.toLowerCase();
      if (key === "t") {
        e.preventDefault();
        createTab("newtab");
      } else if (key === "w" && activeTabId) {
        e.preventDefault();
        closeTab(activeTabId);
      } else if (key === "l") {
        e.preventDefault();
        omniboxInput.focus();
        omniboxInput.select();
      } else if (key === "h") {
        e.preventDefault();
        createTab("history");
      }
    });

    window.addEventListener("message", (event) => {
      if (event.origin !== window.location.origin || !event.data || typeof event.data !== "object") {
        return;
      }

      if (event.data.type === "velo:open-tab" && typeof event.data.url === "string") {
        const rawUrl = event.data.url.startsWith(PREFIX)
          ? event.data.url.slice(PREFIX.length)
          : event.data.url;
        if (getDestination(rawUrl)) {
          createTab("proxy", rawUrl);
        }
        return;
      }

      const owner = tabs.find((t) => t.iframe && t.iframe.contentWindow === event.source);
      if (!owner) return;

      if (event.data.type === "velo:loading") {
        startLoading(owner);
        return;
      }

      if (event.data.type === "velo:nav") {
        if (typeof event.data.url === "string" && event.data.url.startsWith(PREFIX)) {
          owner.url = event.data.url.slice(PREFIX.length);
          recordVisitedOrigin(owner.url);
        }
        if (typeof event.data.title === "string" && event.data.title.trim()) {
          owner.title = event.data.title.trim();
        }
        updateTabHeader(owner);
        if (owner.url) {
          recordHistory(owner.url, owner.title);
        }
        if (owner.id === activeTabId) {
          updateNavControls();
        }
        saveSession();
      }
    });

    applyShellCloak();

    let restored = false;
    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      if (saved && Array.isArray(saved.tabs) && saved.tabs.length > 0) {
        for (const item of saved.tabs) {
          if (item && item.kind) {
            createTab(item.kind, item.url || "");
          }
        }
        if (tabs.length > 0) {
          const idx = Math.max(0, Math.min(tabs.length - 1, Number(saved.activeIndex || 0)));
          switchTab(tabs[idx].id);
          restored = true;
        }
      }
    } catch {
      // Ignore corrupt session storage
    }

    if (!restored) {
      createTab("newtab");
    }
  })();
  </script>
</body>
</html>`;
}

module.exports = {
  renderWorkspacePage,
};
