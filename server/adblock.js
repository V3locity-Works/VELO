"use strict";

const PETER_LOWE_LIST_URL =
  "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=nohtml&showintro=0&mimetype=plaintext";

const BUILTIN_BLOCKED_DOMAINS = new Set([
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
]);

let blockedDomains = new Set(BUILTIN_BLOCKED_DOMAINS);
let blocklistSource = "Built-in list";
let lastUpdatedAt = null;
let refreshTimer = null;

// 1x1 transparent GIF so blocked ad images don't show broken-image icons
const TRANSPARENT_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64",
);

let blockedCount = 0;

function parseBlocklistText(text) {
  const domains = [];
  if (typeof text !== "string") {
    return domains;
  }

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split("#", 1)[0].trim().toLowerCase();
    if (!line) continue;

    const parts = line.split(/\s+/);
    const candidate = parts.length >= 2 && /^(127\.0\.0\.1|0\.0\.0\.0|::1)$/.test(parts[0])
      ? parts[1]
      : parts.length === 1
        ? parts[0]
        : "";

    if (
      candidate &&
      candidate !== "localhost" &&
      candidate.includes(".") &&
      /^[a-z0-9.-]+$/.test(candidate) &&
      !candidate.startsWith(".") &&
      !candidate.endsWith(".")
    ) {
      domains.push(candidate);
    }
  }

  return domains;
}

async function refreshBlocklist({
  fetchImpl = globalThis.fetch,
  url = PETER_LOWE_LIST_URL,
  minDomains = 0,
} = {}) {
  if (typeof fetchImpl !== "function") {
    return { ok: false, count: blockedDomains.size, source: blocklistSource };
  }

  try {
    const res = await fetchImpl(url, {
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": "VELO-Proxy/1.2" },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const text = await res.text();
    const parsed = parseBlocklistText(text);
    if (parsed.length < minDomains) {
      throw new Error(`Unexpectedly small blocklist (${parsed.length} domains)`);
    }

    blockedDomains = new Set([...BUILTIN_BLOCKED_DOMAINS, ...parsed]);
    blocklistSource = "Peter Lowe + built-in";
    lastUpdatedAt = new Date().toISOString();
    return { ok: true, count: blockedDomains.size, source: blocklistSource };
  } catch (error) {
    return {
      ok: false,
      count: blockedDomains.size,
      source: blocklistSource,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function initAdblockBlocklist() {
  if (!refreshTimer) {
    refreshTimer = setInterval(() => {
      refreshBlocklist({ minDomains: 100 });
    }, 24 * 60 * 60 * 1000);
    refreshTimer.unref();
  }

  return refreshBlocklist({ minDomains: 100 }).then((result) => {
    if (result.ok) {
      console.log(`Adblocker loaded ${result.count} domains (${result.source})`);
    } else {
      console.warn(`Adblocker using fallback list (${result.count} domains): ${result.error || "unavailable"}`);
    }
    return result;
  });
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
    if (blockedDomains.has(candidate)) {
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
    domainCount: blockedDomains.size,
    blocklistSource,
    lastUpdatedAt,
  };
}

module.exports = {
  getAdblockStats,
  handleAdblockRequest,
  initAdblockBlocklist,
  isBlockedAdUrl,
  parseBlocklistText,
  refreshBlocklist,
};
