"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isAllowedTarget,
  isAuthorized,
  isPublicAddress,
  stripClientIdentityHeaders,
  usesBasicAuth,
} = require("../security");

test("allows public unicast IP addresses and blocks private or special ranges", () => {
  assert.equal(isPublicAddress("8.8.8.8"), true);
  assert.equal(isPublicAddress("2606:4700:4700::1111"), true);

  for (const address of [
    "127.0.0.1",
    "10.0.0.1",
    "169.254.169.254",
    "192.168.1.1",
    "::1",
    "fc00::1",
    "::ffff:127.0.0.1",
  ]) {
    assert.equal(isPublicAddress(address), false, `${address} should be blocked`);
  }
});

test("allows only credential-free HTTP(S) URLs on standard ports", () => {
  assert.equal(isAllowedTarget("https://example.com/path"), true);
  assert.equal(isAllowedTarget("http://example.com:80/path"), true);
  assert.equal(isAllowedTarget("https://example.com:443/path"), true);
  assert.equal(isAllowedTarget("http://example.com:8080/"), false);
  assert.equal(isAllowedTarget("http://127.0.0.1/"), false);
  assert.equal(isAllowedTarget("http://[::1]/"), false);
  assert.equal(isAllowedTarget("file:///etc/passwd"), false);
  assert.equal(isAllowedTarget("https://user:pass@example.com/"), false);
});

test("requires valid Basic credentials", () => {
  const headers = {
    authorization: `Basic ${Buffer.from("proxy-user:correct horse battery staple").toString("base64")}`,
  };
  assert.equal(isAuthorized(headers, "proxy-user", "correct horse battery staple"), true);
  assert.equal(isAuthorized(headers, "proxy-user", "wrong password"), false);
  assert.equal(isAuthorized({}, "proxy-user", "correct horse battery staple"), false);
});

test("removes proxy credentials and client IP forwarding headers upstream", () => {
  const headers = {
    authorization: "Basic private-credentials",
    forwarded: "for=192.0.2.1",
    "x-forwarded-for": "192.0.2.1",
    "x-real-ip": "192.0.2.1",
    "x-original-forwarded-for": "192.0.2.1",
    accept: "text/html",
  };
test("preserves upstream Bearer authorization tokens", () => {
  const headers = {
    authorization: "Bearer spotify-access-token",
    "x-forwarded-for": "192.0.2.1",
  };

  stripClientIdentityHeaders(headers);

  assert.deepEqual(headers, {
    authorization: "Bearer spotify-access-token",
  });
});
  
  stripClientIdentityHeaders(headers);

  assert.deepEqual(headers, { accept: "text/html" });
});

test("skips Basic auth only inside GitHub Codespaces", () => {
  assert.equal(usesBasicAuth({ CODESPACES: "true" }), false);
  assert.equal(usesBasicAuth({}), true);
  assert.equal(usesBasicAuth({ CODESPACES: "false" }), true);
});
