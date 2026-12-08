"use strict";

const PETER_LOWE_URL =
  "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=hosts&showintro=0&mimetype=plaintext";

const BUILTIN_DOMAINS = [
  // Google & DoubleClick Ads / Analytics
  "doubleclick.net",
  "googlesyndication.com",
  "googleadservices.com",
  "adservice.google.com",
  "google-analytics.com",
  "analytics.google.com",
  "googletagmanager.com",
  "googletagservices.com",
  "ampproject.org",

  // Major Ad Networks
  "amazon-adsystem.com",
  "adnxs.com",
  "criteo.com",
  "criteo.net",
  "rubiconproject.com",
  "pubmatic.com",
  "openx.net",
  "casalemedia.com",
  "adsrvr.org",
  "bidswitch.net",
  "indexww.com",
  "smartadserver.com",
  "media.net",
  "yieldmo.com",
  "triplelift.com",
  "sharethrough.com",
  "33across.com",
  "undertone.com",
  "sovrn.com",
  "teads.tv",
  "spotxchange.com",
  "moatads.com",
  "doubleverify.com",
  "adsafeprotected.com",

  // Native / Pop-up Ad Networks
  "taboola.com",
  "outbrain.com",
  "mgid.com",
  "revcontent.com",
  "zergnet.com",
  "propellerads.com",
  "popads.net",
  "popcash.net",
  "adsterra.com",
  "exoclick.com",
  "juicyads.com",
  "clickadu.com",
  "adcash.com",
  "monetag.com",

  // Trackers, Pixels & Telemetry
  "improving.duckduckgo.com",
  "scorecardresearch.com",
  "quantserve.com",
  "omtrdc.net",
  "demdex.net",
  "krxd.net",
  "bluekai.com",
  "mathtag.com",
  "rlcdn.com",
  "liveramp.com",
  "hotjar.com",
  "mouseflow.com",
  "fullstory.com",
  "clarity.ms",
  "mixpanel.com",
  "amplitude.com",
  "segment.io",
  "segment.com",
  "browser-intake-datadoghq.com",
  "bugsnag.com",
  "nr-data.net",
  "branch.io",
  "appsflyer.com",
  "adjust.com",
  "chartbeat.com",
  "parsely.com",
  "bat.bing.com",
  "ads-twitter.com",
  "analytics.twitter.com",
  "pixel.facebook.com",
  "an.facebook.com",
  "analytics.tiktok.com",
  "ads.linkedin.com",
  "px.ads.linkedin.com",
  "ads.yahoo.com",
  "advertising.com",
];

const BLOCKED_DOMAINS = new Set(BUILTIN_DOMAINS);

// 1x1 transparent GIF so blocked ad images don't show broken-image icons
const TRANSPARENT_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64",
);

const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

let blockedCount = 0;
let listSource = "built-in";
let lastUpdated = null;

function parseBlocklistText(text) {
  if (typeof text !== "string" || !text) {
    return [];
  }

  const domains = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split("#", 1)[0].trim().toLowerCase();
    if (!line) continue;

    const parts = line.split(/\s+/);
    const candidate = parts.length >= 2 && (parts[0] === "127.0.0.1" || parts[0] === "0.0.0.0")
      ? parts[1]
      : parts[0];

    if (
      candidate === "localhost" ||
      candidate === "localhost.localdomain" ||
      !DOMAIN_RE.test(candidate)
    ) {
      continue;
    }

    domains.push(candidate);
  }

  return domains;
}

async function refreshBlocklist({
  fetchImpl = globalThis.fetch,
  url = PETER_LOWE_URL,
  timeoutMs = 8000,
} = {}) {
  if (typeof fetchImpl !== "function") {
    return { updated: false, domainCount: BLOCKED_DOMAINS.size, listSource, error: "fetch unavailable" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("timeout"), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      signal: controller.signal,
    });
    if (!response || !response.ok) {
      throw new Error(`HTTP ${response ? response.status : "unknown"}`);
    }

    const body = await response.text();
    const parsed = parseBlocklistText(body);
    if (parsed.length === 0) {
      throw new Error("Empty blocklist response");
    }

    for (const domain of parsed) {
      BLOCKED_DOMAINS.add(domain);
    }
    listSource = "peter-lowe";
    lastUpdated = new Date().toISOString();

    return {
      updated: true,
      domainCount: BLOCKED_DOMAINS.size,
      listSource,
      lastUpdated,
    };
  } catch (error) {
    return {
      updated: false,
      domainCount: BLOCKED_DOMAINS.size,
      listSource,
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    clearTimeout(timer);
  }
}

function isBlockedAdUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  const parts = parsed.hostname.toLowerCase().split(".");
  for (let i = 0; i < parts.length - 1; i += 1) {
    const candidate = parts.slice(i).join(".");
    if (BLOCKED_DOMAINS.has(candidate)) {
      return true;
    }
  }

  return parsed.pathname.includes("/pagead/js/adsbygoogle.js");
}

function handleAdblockRequest(data) {
  if (!isBlockedAdUrl(data.url)) {
    return false;
  }

  blockedCount += 1;

  const dest = String(data.clientRequest?.headers?.["sec-fetch-dest"] || "");
  const pathname = new URL(data.url).pathname.toLowerCase();

  if (dest === "script" || pathname.endsWith(".js") || pathname.endsWith(".mjs")) {
    data.clientResponse.status(200).type("application/javascript").send("/* blocked by VELO */");
    return true;
  }

  if (dest === "style" || pathname.endsWith(".css")) {
    data.clientResponse.status(200).type("text/css").send("/* blocked by VELO */");
    return true;
  }

  if (dest === "image" || /\.(gif|png|jpe?g|webp|svg|ico)$/.test(pathname)) {
    data.clientResponse.status(200).type("image/gif").send(TRANSPARENT_GIF);
    return true;
  }

  data.clientResponse.status(204).end();
  return true;
}

function getAdblockStats() {
  return {
    blockedCount,
    domainCount: BLOCKED_DOMAINS.size,
    listSource,
    lastUpdated,
  };
}

module.exports = {
  getAdblockStats,
  handleAdblockRequest,
  isBlockedAdUrl,
  parseBlocklistText,
  refreshBlocklist,
};
