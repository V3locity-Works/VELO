"use strict";

const crypto = require("node:crypto");
const dns = require("node:dns");
const ipaddr = require("ipaddr.js");

function isPublicAddress(address) {
  try {
    return ipaddr.process(address).range() === "unicast";
  } catch {
    return false;
  }
}

function safeLookup(hostname, options, callback) {
  const lookupOptions = typeof options === "object" && options !== null ? options : {};
  const family = typeof options === "number" ? options : lookupOptions.family || 0;

  dns.lookup(hostname, { all: true, family, verbatim: true }, (error, records) => {
    if (error) {
      callback(error);
      return;
    }

    if (!records.length || records.some(({ address }) => !isPublicAddress(address))) {
      callback(new Error("Proxy connections to non-public IP addresses are blocked"));
      return;
    }

    if (lookupOptions.all) {
      callback(null, records);
      return;
    }

    callback(null, records[0].address, records[0].family);
  });
}

function isAllowedTarget(target) {
  try {
    const url = new URL(target);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return false;

    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    if (ipaddr.isValid(hostname) && !isPublicAddress(hostname)) return false;

    const allowedPort = url.protocol === "https:" ? "443" : "80";
    return !url.port || url.port === allowedPort;
  } catch {
    return false;
  }
}

function stripClientIdentityHeaders(headers) {
  for (const name of Object.keys(headers)) {
    const header = name.toLowerCase();
    if (header === "authorization") {
      if (/^Basic\s+/i.test(String(headers[name] || ""))) {
        delete headers[name];
      }
      continue;
    }
    if (
      header === "proxy-authorization"
      || header === "forwarded"
      || header === "via"
      || header.startsWith("x-forwarded-")
      || header === "x-real-ip"
      || header === "x-client-ip"
      || header === "x-original-forwarded-for"
      || header === "x-forwarded-client-cert"
      || header === "cf-connecting-ip"
      || header === "true-client-ip"
    ) {
      delete headers[name];
    }
  }
}

function matchesSecret(candidate, expected) {
  const candidateHash = crypto.createHash("sha256").update(candidate).digest();
  const expectedHash = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(candidateHash, expectedHash);
}

function isAuthorized(headers, username, password) {
  const match = /^Basic\s+([A-Za-z0-9+/]+={0,2})$/i.exec(headers.authorization ?? "");
  if (!match) return false;

  const credentials = Buffer.from(match[1], "base64").toString("utf8");
  const separator = credentials.indexOf(":");
  if (separator < 0) return false;

  const suppliedUsername = credentials.slice(0, separator);
  const suppliedPassword = credentials.slice(separator + 1);
  return matchesSecret(suppliedUsername, username) && matchesSecret(suppliedPassword, password);
}

function usesBasicAuth(env = process.env) {
  return env.CODESPACES !== "true";
}

module.exports = {
  isAllowedTarget,
  isAuthorized,
  isPublicAddress,
  safeLookup,
  stripClientIdentityHeaders,
  usesBasicAuth,
};
