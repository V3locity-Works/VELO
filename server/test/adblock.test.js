"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getAdblockStats,
  isBlockedAdUrl,
  parseBlocklistText,
  refreshBlocklist,
} = require("../adblock");

test("parseBlocklistText handles plain domains, hosts lines, comments, and localhost", () => {
  const sample = `
# Peter Lowe style
127.0.0.1 ads.example.com
0.0.0.0 tracker.example.org # inline comment
localhost
127.0.0.1 localhost
invalid_host
plain-ad-domain.net
`;

  assert.deepEqual(parseBlocklistText(sample), [
    "ads.example.com",
    "tracker.example.org",
    "plain-ad-domain.net",
  ]);
});

test("refreshBlocklist merges fetched domains and falls back cleanly on error", async () => {
  const okResult = await refreshBlocklist({
    fetchImpl: async () => ({
      ok: true,
      text: async () => "custom-ad-network.example\n127.0.0.1 metrics.example.test\n",
    }),
  });

  assert.equal(okResult.ok, true);
  assert.equal(isBlockedAdUrl("https://sub.custom-ad-network.example/script.js"), true);
  assert.equal(isBlockedAdUrl("https://metrics.example.test/pixel.gif"), true);
  assert.equal(isBlockedAdUrl("https://en.wikipedia.org/wiki/Main_Page"), false);

  const stats = getAdblockStats();
  assert.equal(stats.blocklistSource, "Peter Lowe + built-in");
  assert.ok(stats.domainCount >= 2);

  const failResult = await refreshBlocklist({
    fetchImpl: async () => {
      throw new Error("network down");
    },
  });
  assert.equal(failResult.ok, false);
  assert.equal(isBlockedAdUrl("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"), true);
});
