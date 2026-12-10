"use strict";

const http = require("node:http");
const https = require("node:https");
const express = require("express");
const Unblocker = require("unblocker");
const cookieLib = require("cookie");

const origCookieSerialize = cookieLib.serialize;
cookieLib.serialize = function safeCookieSerialize(name, val, options) {
  try {
    return origCookieSerialize.call(this, name, val, options);
  } catch {
    try {
      const safeName = String(name ?? "").replace(/[^\w.!#$%&'*+\-^`|~]/g, "_") || "cookie";
      const safeVal = encodeURIComponent(String(val ?? ""));
      return origCookieSerialize.call(this, safeName, safeVal, {
        ...options,
        encode: (v) => v,
      });
    } catch {
      return "";
    }
  }
};

const { getAdblockStats, handleAdblockRequest, initAdblockBlocklist } = require("./adblock");
const { getCodespacesProxyHost } = require("./codespaces-host");
const { createNavigationGuard } = require("./navigation-guard");
const { renderWorkspacePage } = require("./workspace");
const {
  isAllowedTarget,
  isAuthorized,
  safeLookup,
  stripClientIdentityHeaders,
  usesBasicAuth,
} = require("./security");

const port = Number(process.env.PORT || 3000);
const username = process.env.PROXY_USERNAME;
const password = process.env.PROXY_PASSWORD;
const pagesOrigin = process.env.PAGES_ORIGIN || "https://lucasmccheese.github.io";
const launcherUrl = process.env.LAUNCHER_URL || `${pagesOrigin}/VELO/`;

if (usesBasicAuth() && (!username || username.includes(":") || !password || password.length < 24)) {
  throw new Error("Set PROXY_USERNAME and a PROXY_PASSWORD of at least 24 characters");
}

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

function wantsHtml(req) {
  const accept = typeof req?.get === "function" ? req.get("accept") : req?.headers?.accept;
  return String(accept || "").includes("text/html");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatUptime(totalSeconds) {
  const secs = Math.floor(totalSeconds);
  const days = Math.floor(secs / 86400);
  const hours = Math.floor((secs % 86400) / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const rem = secs % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m ${rem}s`;
  if (mins > 0) return `${mins}m ${rem}s`;
  return `${rem}s`;
}

function renderStatusPage({
  eyebrow,
  badge,
  tone = "info",
  title,
  summary,
  stats = [],
  tips = [],
  showRetry = false,
}) {
  const safeLauncher = escapeHtml(launcherUrl);
  const statsHtml = stats.length
    ? `<div class="stats">${stats
        .map(
          ([label, val]) =>
            `<div class="stat"><span class="stat-label">${escapeHtml(label)}</span><span class="stat-value">${escapeHtml(val)}</span></div>`,
        )
        .join("")}</div>`
    : "";

  const tipsHtml = tips.length
    ? `<ul class="tips">${tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join("")}</ul>`
    : "";

  const retryButton = showRetry
    ? `<a class="btn btn-secondary" href="">Try Again</a>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#10131c">
  <title>${escapeHtml(title)} | VELO</title>
  <style>
    :root {
      color-scheme: dark;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #10131c;
      color: #f5f7ff;
    }
    * { box-sizing: border-box; }
    body {
      min-height: 100vh;
      margin: 0;
      display: grid;
      place-items: center;
      padding: 24px;
      background: radial-gradient(ellipse at 50% 35%, #202c4a 0, #10131c 56%);
    }
    main {
      width: min(100%, 580px);
      padding: clamp(28px, 6vw, 48px);
      border: 1px solid #ffffff1a;
      border-radius: 24px;
      background: #171b28ef;
      box-shadow: 0 24px 80px #0006;
    }
    .top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .eyebrow {
      margin: 0;
      color: #92a9ff;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid #39425a;
      background: #0e111a;
      font-size: 0.8rem;
      font-weight: 600;
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; }
    .tone-ok .badge { border-color: #2f7a4d; color: #9cf2be; }
    .tone-ok .dot { background: #4ade80; box-shadow: 0 0 10px #4ade8099; }
    .tone-info .badge { border-color: #46588c; color: #b9c7ff; }
    .tone-info .dot { background: #8299ff; box-shadow: 0 0 10px #8299ff99; }
    .tone-warn .badge { border-color: #7c5e24; color: #ffd98a; }
    .tone-warn .dot { background: #fbbf24; box-shadow: 0 0 10px #fbbf2499; }
    .tone-error .badge { border-color: #7f2f38; color: #ffb7b7; }
    .tone-error .dot { background: #f87171; box-shadow: 0 0 10px #f8717199; }
    h1 { margin: 0; font-size: clamp(1.75rem, 6vw, 2.5rem); letter-spacing: -0.04em; }
    .summary { margin: 12px 0 0; color: #b7bfd3; line-height: 1.6; }
    .stats {
      margin-top: 24px;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .stat {
      padding: 12px 14px;
      border: 1px solid #39425a;
      border-radius: 12px;
      background: #0e111a;
      display: grid;
      gap: 4px;
    }
    .stat-label { color: #8992a8; font-size: 0.76rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; }
    .stat-value { color: #f5f7ff; font-size: 0.94rem; font-weight: 600; word-break: break-word; }
    .tips {
      margin: 20px 0 0;
      padding: 14px 18px 14px 34px;
      border: 1px solid #39425a;
      border-radius: 12px;
      background: #0e111a;
      color: #c6cce0;
      line-height: 1.6;
      font-size: 0.92rem;
    }
    .actions { margin-top: 26px; display: flex; gap: 10px; flex-wrap: wrap; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 46px;
      padding: 0 20px;
      border-radius: 12px;
      font: inherit;
      font-weight: 700;
      text-decoration: none;
    }
    .btn-primary { background: #8299ff; color: #10131c; }
    .btn-primary:hover { background: #a4b4ff; }
    .btn-secondary { border: 1px solid #39425a; background: #0e111a; color: #f5f7ff; }
    .btn-secondary:hover { border-color: #8299ff; background: #202638; }
    @media (max-width: 480px) {
      .stats { grid-template-columns: 1fr; }
      .actions { flex-direction: column; }
    }
  </style>
</head>
<body>
  <main class="tone-${escapeHtml(tone)}">
    <div class="top-row">
      <p class="eyebrow">${escapeHtml(eyebrow)}</p>
      <span class="badge"><span class="dot" aria-hidden="true"></span>${escapeHtml(badge)}</span>
    </div>
    <h1>${escapeHtml(title)}</h1>
    <p class="summary">${escapeHtml(summary)}</p>
    ${statsHtml}
    ${tipsHtml}
    <div class="actions">
      <a class="btn btn-primary" href="${safeLauncher}">Open VELO Launcher</a>
      ${retryButton}
    </div>
  </main>
</body>
</html>`;
}

function sendStatusResponse(req, res, statusCode, plainText, pageOptions) {
  if (wantsHtml(req)) {
    res.status(statusCode).type("html").send(renderStatusPage(pageOptions));
    return;
  }
  res.status(statusCode).type("text").send(plainText);
}

function getCookie(req, name) {
  const raw = req?.headers?.cookie;
  if (!raw) {
    return null;
  }

  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) {
      continue;
    }
    if (part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return null;
      }
    }
  }

  return null;
}

function authenticate(req, res, next) {
  if (!usesBasicAuth() || isAuthorized(req.headers, username, password)) {
    next();
    return;
  }

  res.set("WWW-Authenticate", 'Basic realm="VELO", charset="UTF-8"');
  sendStatusResponse(req, res, 401, "Proxy authentication required", {
    eyebrow: "VELO • 401",
    badge: "Auth Required",
    tone: "warn",
    title: "Sign in to use this proxy",
    summary: "This backend is protected with HTTP Basic authentication to keep strangers out.",
    tips: [
      "Enter your PROXY_USERNAME and PROXY_PASSWORD when prompted by your browser.",
      "Refresh the page if you canceled the sign-in dialog.",
    ],
    showRetry: true,
  });
}

const httpAgent = new http.Agent({
  keepAlive: true,
  lookup: safeLookup,
  maxSockets: 64,
});
const httpsAgent = new https.Agent({
  keepAlive: true,
  lookup: safeLookup,
  maxSockets: 64,
});

const proxyConfig = {
  prefix: "/proxy/",
  host: getCodespacesProxyHost(process.env, port),
  httpAgent,
  httpsAgent,
  requestMiddleware: [
    (data) => {
      stripClientIdentityHeaders(data.headers);
      if (data.headers?.cookie) {
        const cleaned = data.headers.cookie
          .split(";")
          .map((part) => part.trim())
          .filter((part) => {
            if (!part) return false;
            const name = part.split("=")[0].trim();
            return name !== "proxy_last_origin" && name !== "proxy_adblock" && name !== "proxy_cloak";
          })
          .join("; ");
        if (cleaned) {
          data.headers.cookie = cleaned;
        } else {
          delete data.headers.cookie;
        }
      }

      if (!isAllowedTarget(data.url)) {
        sendStatusResponse(
          data.clientRequest,
          data.clientResponse,
          403,
          "This destination is not allowed. The proxy supports public websites over HTTP or HTTPS on standard ports only.",
          {
            eyebrow: "VELO • 403",
            badge: "Blocked Destination",
            tone: "warn",
            title: "That destination isn't allowed",
            summary: "For security, VELO only connects to public websites over HTTP or HTTPS on ports 80 and 443.",
            tips: [
              "Private network, localhost, and internal cloud IP addresses are blocked (SSRF protection).",
              "Make sure the website address starts with https:// or http:// and doesn't use a custom port.",
            ],
          },
        );
        return;
      }

      const adblockEnabled = getCookie(data.clientRequest, "proxy_adblock") !== "0";
      if (adblockEnabled) {
        handleAdblockRequest(data);
      }
    },
  ],
  responseMiddleware: [
      createNavigationGuard("/proxy/"),
      (data) => {
        data.headers["referrer-policy"] = "same-origin";
        delete data.headers["x-frame-options"];
        for (const cspHeader of ["content-security-policy", "content-security-policy-report-only"]) {
          const csp = data.headers[cspHeader];
          if (typeof csp === "string") {
            const cleaned = csp.replace(/frame-ancestors[^;]*(;|$)/gi, "").trim();
            if (cleaned) {
              data.headers[cspHeader] = cleaned;
            } else {
              delete data.headers[cspHeader];
            }
          }
        }
      },
    ],
};

const unblocker = new Unblocker(proxyConfig);
const getRealUrl = Unblocker.getRealUrl(proxyConfig);

function getProxyOriginFromPath(rawPath) {
  if (!rawPath || !rawPath.startsWith(proxyConfig.prefix)) {
    return null;
  }

  let targetUrl;
  try {
    targetUrl = new URL(rawPath.slice(proxyConfig.prefix.length));
  } catch {
    return null;
  }

  if (!isAllowedTarget(targetUrl.href)) {
    return null;
  }

  return targetUrl.origin;
}

function getEscapedTargetOrigin(req) {
  const forwardedHost = req.get("x-forwarded-host")?.split(",")[0].trim();
  const expectedHost = proxyConfig.host || forwardedHost || req.get("host");
  const referer = req.get("referer");

  if (referer) {
    try {
      const refererUrl = new URL(referer);
      if (!expectedHost || refererUrl.host === expectedHost) {
        const fromReferer = getProxyOriginFromPath(refererUrl.pathname + refererUrl.search);
        if (fromReferer) {
          return fromReferer;
        }
      }
    } catch {
      // Ignore malformed Referer header
    }
  }

  const fetchSite = req.get("sec-fetch-site");
  if (fetchSite === "same-origin" || (!fetchSite && referer)) {
    const fromCookie = getCookie(req, "proxy_last_origin");
    if (fromCookie && isAllowedTarget(fromCookie)) {
      return new URL(fromCookie).origin;
    }
  }

  return null;
}

function tryRecoverEscapedNavigation(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return false;
  }

  const targetOrigin = getEscapedTargetOrigin(req);
  if (!targetOrigin) {
    return false;
  }

  let targetUrl;
  try {
    targetUrl = new URL(req.originalUrl, targetOrigin);
  } catch {
    return false;
  }

  if (targetUrl.origin !== targetOrigin || !isAllowedTarget(targetUrl.href)) {
    return false;
  }

  res.redirect(302, `${proxyConfig.prefix}${targetUrl.href}`);
  return true;
}

app.get("/healthz", (req, res) => {
  if (req.get("Origin") === pagesOrigin) {
    res.set("Access-Control-Allow-Origin", pagesOrigin);
    res.vary("Origin");
  }

  const environmentMode = proxyConfig.host ? "GitHub Codespaces" : "Managed / Custom Host";
  const authMode = usesBasicAuth() ? "HTTP Basic Auth" : "Codespaces Private Port";

  sendStatusResponse(req, res, 200, "ok", {
    eyebrow: "VELO • Health Check",
    badge: "200 OK — Online",
    tone: "ok",
    title: "Proxy server is online",
    summary: "Your backend is awake, healthy, and ready to proxy websites through the launcher.",
    stats: [
      ["Status", "Healthy (200 OK)"],
      ["Uptime", formatUptime(process.uptime())],
      ["Environment", environmentMode],
      ["Protection", authMode],
      ["Ads Blocked", `${getAdblockStats().blockedCount} this session`],
    ],
  });
});

app.use(authenticate);

app.get("/_velo/launch", (req, res) => {
  const destination = typeof req.query.url === "string" ? req.query.url : "";
  if (!isAllowedTarget(destination)) {
    sendStatusResponse(req, res, 403, "This destination is not allowed.", {
      eyebrow: "VELO • 403",
      badge: "Blocked Destination",
      tone: "warn",
      title: "That destination isn't allowed",
      summary: "VELO only launches public HTTP or HTTPS websites on ports 80 and 443.",
    });
    return;
  }

  const adblockValue = req.query.adblock === "0" ? "0" : "1";
  const cloakValue = typeof req.query.cloak === "string" ? req.query.cloak : "";
  res.append("Set-Cookie", `proxy_adblock=${adblockValue}; Path=/; SameSite=Lax`);
  res.append("Set-Cookie", `proxy_cloak=${encodeURIComponent(cloakValue)}; Path=/; SameSite=Lax`);
  res.redirect(302, `${proxyConfig.prefix}${destination}`);
});
app.get("/_velo/app", (req, res) => {
    if (req.query.adblock === "0" || req.query.adblock === "1") {
      res.append("Set-Cookie", `proxy_adblock=${req.query.adblock}; Path=/; SameSite=Lax`);
    }
    if (typeof req.query.cloak === "string") {
      res.append("Set-Cookie", `proxy_cloak=${encodeURIComponent(req.query.cloak)}; Path=/; SameSite=Lax`);
    }

    const adblockEnabled = req.query.adblock
      ? req.query.adblock !== "0"
      : getCookie(req, "proxy_adblock") !== "0";
    const cloakPreset = typeof req.query.cloak === "string"
      ? req.query.cloak
      : (getCookie(req, "proxy_cloak") || "");

    const environmentMode = proxyConfig.host ? "GitHub Codespaces" : "Managed / Custom Host";
    const authMode = usesBasicAuth() ? "HTTP Basic Auth" : "Codespaces Private Port";
    const proxyOrigin = proxyConfig.host
      ? `https://${proxyConfig.host}`
      : `${req.protocol}://${req.get("host")}`;

    const adStats = getAdblockStats();
    res.status(200).type("html").send(renderWorkspacePage({
      proxyOrigin,
      launcherUrl,
      adblockEnabled,
      cloakPreset,
      blockedCount: adStats.blockedCount,
      domainCount: adStats.domainCount,
      blocklistSource: adStats.blocklistSource,
      environmentMode,
      authMode,
    }));
  });
  app.get("/_velo/stats", (req, res) => {
    const adStats = getAdblockStats();
    res.json({
      adblockEnabled: getCookie(req, "proxy_adblock") !== "0",
      cloak: getCookie(req, "proxy_cloak") || "",
      blockedCount: adStats.blockedCount,
      domainCount: adStats.domainCount,
      blocklistSource: adStats.blocklistSource,
    });
  });

  app.post("/_velo/clear-data", (req, res) => {
    const rawCookies = req.headers?.cookie || "";
    for (const part of rawCookies.split(";")) {
      const eq = part.indexOf("=");
      if (eq <= 0) continue;
      const name = part.slice(0, eq).trim();
      if (!name || name.startsWith(".Tunnels.Relay.") || name.startsWith("tunnel_")) {
        continue;
      }
      res.append("Set-Cookie", `${name}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`);
    }

    const host = proxyConfig.host || req.get("host") || "";
    if (!host.endsWith(".app.github.dev")) {
      res.set("Clear-Site-Data", '"cookies", "storage"');
    } else {
      res.set("Clear-Site-Data", '"storage"');
    }

    res.json({ cleared: true });
  });
app.post("/_velo/power/sleep", (req, res) => {
    res.json({ ok: true, status: "sleeping" });
    setTimeout(() => {
      if (process.env.CODESPACES === "true" && process.env.CODESPACE_NAME) {
        const { exec } = require("node:child_process");
        exec(`gh codespace stop -c "${process.env.CODESPACE_NAME}"`, (err) => {
          if (err) {
            console.error("gh codespace stop failed, exiting process:", err.message);
            process.exit(0);
          }
        });
      } else {
        process.exit(0);
      }
    }, 600);
  });
app.get("/", (req, res) => {
  if (req.originalUrl !== "/" && tryRecoverEscapedNavigation(req, res)) {
    return;
  }

  sendStatusResponse(req, res, 200, "Use the VELO GitHub Pages launcher to browse.", {
    eyebrow: "VELO • Backend",
    badge: "Ready",
    tone: "info",
    title: "Start from the launcher",
    summary: "This address is your proxy server endpoint. Open the VELO launcher to pick a site or run a search.",
    stats: [
      ["Endpoint", proxyConfig.host || req.get("host") || `Port ${port}`],
      ["Protection", usesBasicAuth() ? "HTTP Basic Auth" : "Codespaces Private Port"],
    ],
  });
});

app.use(proxyConfig.prefix, (req, res, next) => {
  const dest = req.get("sec-fetch-dest");
    if (req.method === "GET" && (dest === "document" || dest === "iframe")) {
    const origin = getProxyOriginFromPath(req.originalUrl);
    if (origin) {
      const origWriteHead = res.writeHead.bind(res);
      res.writeHead = (statusCode, statusMessage, headers) => {
        let hdrs = headers;
        if (typeof statusMessage === "object" && statusMessage !== null) {
          hdrs = statusMessage;
        }
        const cookie = `proxy_last_origin=${encodeURIComponent(origin)}; Path=/; HttpOnly; SameSite=Lax`;
        if (hdrs && typeof hdrs === "object") {
          const prev = hdrs["set-cookie"] || hdrs["Set-Cookie"];
          delete hdrs["Set-Cookie"];
          hdrs["set-cookie"] = Array.isArray(prev)
            ? [...prev, cookie]
            : prev
              ? [prev, cookie]
              : [cookie];
        } else {
          res.append("Set-Cookie", cookie);
        }
        return typeof statusMessage === "object" && statusMessage !== null
          ? origWriteHead(statusCode, hdrs)
          : origWriteHead(statusCode, statusMessage, hdrs);
      };
    }
  }
  next();
});

app.use((req, res, next) => {
  if (!req.url.startsWith(proxyConfig.prefix) || !req.url.includes("__proxy_cookies_to=")) {
    next();
    return;
  }

  const qIndex = req.url.indexOf("?");
  if (qIndex === -1) {
    next();
    return;
  }

  const base = req.url.slice(0, qIndex);
  const rawQuery = req.url.slice(qIndex + 1);
  const parts = rawQuery.split("&");
  let encodedTarget = null;
  const extraParts = [];

  for (const part of parts) {
    if (encodedTarget === null && part.startsWith("__proxy_cookies_to=")) {
      encodedTarget = part.slice("__proxy_cookies_to=".length);
    } else if (part) {
      extraParts.push(part);
    }
  }

  if (encodedTarget === null || extraParts.length === 0) {
    next();
    return;
  }

  try {
    let target = decodeURIComponent(encodedTarget);
    for (let i = 0; i < extraParts.length; i += 1) {
      const part = extraParts[i];
      if (i === 0 && !part.includes("=") && target.includes("?")) {
        target += part;
      } else {
        const sep = target.includes("?")
          ? (target.endsWith("?") || target.endsWith("&") ? "" : "&")
          : "?";
        target += sep + part;
      }
    }

    const parsed = new URL(target);
    if (isAllowedTarget(parsed.href)) {
      req.url = `${base}?__proxy_cookies_to=${encodeURIComponent(parsed.href)}`;
    }
  } catch {
    // Leave req.url unchanged if __proxy_cookies_to is malformed
  }

  next();
});

app.use(unblocker);

app.use((req, res, next) => {
  if (req.path !== "/favicon.ico" && tryRecoverEscapedNavigation(req, res)) {
    return;
  }
  next();
});

app.use((req, res) => {
  sendStatusResponse(req, res, 404, "Not found", {
    eyebrow: "VELO • 404",
    badge: "Not Found",
    tone: "error",
    title: "Page not found",
    summary: "That path doesn't exist on the proxy server. Head back to the launcher to enter a website URL.",
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  console.error("Proxy request failed:", error.message);
  sendStatusResponse(
    req,
    res,
    502,
    "Proxy could not reach this page. The site may be offline, block proxies, or use features this proxy cannot handle. Check the proxy connection and try another site.",
    {
      eyebrow: "VELO • 502",
      badge: "Upstream Error",
      tone: "error",
      title: "Could not reach that site",
      summary: "The proxy server connected, but the destination website failed to respond properly.",
      tips: [
        "The destination website may be down or took too long to respond.",
        "Some sites block cloud/datacenter IP addresses or require browser features an HTML proxy can't emulate.",
        "Double-check the URL spelling and try again or pick another site from the launcher.",
      ],
      showRetry: true,
    },
  );
});

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled proxy rejection:", reason instanceof Error ? reason.message : reason);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught proxy error:", error.message);
});

const server = app.listen(port, "0.0.0.0", () => {
  console.log(`VELO listening on port ${port}`);
  initAdblockBlocklist();
});

server.on("upgrade", (req, socket, head) => {
  if (usesBasicAuth() && !isAuthorized(req.headers, username, password)) {
    socket.write(
      'HTTP/1.1 401 Unauthorized\r\nWWW-Authenticate: Basic realm="VELO"\r\nConnection: close\r\n\r\n',
    );
    socket.destroy();
    return;
  }

  let target;
  try {
    target = getRealUrl(req.url);
  } catch {
    target = null;
  }

  if (!isAllowedTarget(target)) {
    socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }

  delete req.headers.authorization;
  unblocker.onUpgrade(req, socket, head);
});
