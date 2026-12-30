import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { describe, it } from "node:test";
import vm from "node:vm";

import { galleryItems, getContactEmail, siteProfile } from "../src/config/gallery.ts";
import { createBoothCode, isValidBoothCode } from "../src/utils/boothStore.ts";
import { triggerHaptic } from "../src/utils/haptics.ts";
import { generateQrMatrix } from "../src/utils/qrGenerator.ts";

function loadRealPrefersMarkdown() {
  const proxyUrl = new URL("../src/proxy.ts", import.meta.url);
  const rawSource = readFileSync(proxyUrl, "utf8");
  assert.match(rawSource, /function\s+prefersMarkdown\s*\(/, "src/proxy.ts must define prefersMarkdown");

  const stripped = stripTypeScriptTypes(rawSource)
    .replace(/^\s*import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/^\s*export\s+(?=(?:const|let|var|function|async\s+function)\b)/gm, "");

  const context = vm.createContext({
    NextResponse: { next: () => ({}), rewrite: () => ({}) },
    Headers,
    Set,
    Number,
  });

  const fn = vm.runInContext(`${stripped}\n;prefersMarkdown;`, context, {
    filename: proxyUrl.pathname,
  });

  assert.equal(typeof fn, "function", "Loaded prefersMarkdown must be a function");
  return fn;
}

const prefersMarkdown = loadRealPrefersMarkdown();

function assertSquareMatrix(matrix, expectedSize, label) {
  assert.equal(matrix.length, expectedSize, `${label}: row count should be ${expectedSize}`);
  for (let r = 0; r < matrix.length; r++) {
    assert.equal(matrix[r].length, expectedSize, `${label}: row ${r} length should be ${expectedSize}`);
    for (let c = 0; c < matrix[r].length; c++) {
      assert.equal(typeof matrix[r][c], "boolean", `${label}: cell [${r},${c}] must be boolean`);
    }
  }
  // ISO/IEC 18004 dark module at (size - 8, 8)
  assert.equal(matrix[expectedSize - 8][8], true, `${label}: dark module must be set`);
}

describe("qrGenerator (ISO/IEC 18004 Versions 1-10, Byte Mode, ECC-M)", () => {
  const versionBoundaries = [
    { version: 1, maxBytes: 14, size: 21 },
    { version: 2, maxBytes: 26, size: 25 },
    { version: 3, maxBytes: 42, size: 29 },
    { version: 4, maxBytes: 62, size: 33 },
    { version: 5, maxBytes: 84, size: 37 },
    { version: 6, maxBytes: 106, size: 41 },
    { version: 7, maxBytes: 122, size: 45 },
    { version: 8, maxBytes: 152, size: 49 },
    { version: 9, maxBytes: 180, size: 53 },
    { version: 10, maxBytes: 213, size: 57 },
  ];

  it("encodes exact max byte capacities for Versions 1 through 10 into square 21..57 matrices", () => {
    for (const { version, maxBytes, size } of versionBoundaries) {
      const payload = "a".repeat(maxBytes);
      assert.equal(new TextEncoder().encode(payload).length, maxBytes);
      const matrix = generateQrMatrix(payload);
      assertSquareMatrix(matrix, size, `V${version} (${maxBytes}B)`);
    }
  });

  it("encodes a short 40-byte URL into a Version 3 (29x29) matrix", () => {
    const url = "https://chakarin.pics/p/0123456789abcdef";
    assert.equal(new TextEncoder().encode(url).length, 40);
    assertSquareMatrix(generateQrMatrix(url), 29, "40B URL");
  });

  it("encodes a 122-byte Vercel preview URL with 64-hex booth code into a Version 7 (45x45) matrix", () => {
    const prefix = "https://portfolio-preview-1234567890-beamingmotion.vercel.app/p/";
    const code = "a".repeat(64);
    const url = `${prefix.slice(0, 122 - code.length)}${code}`;
    assert.equal(new TextEncoder().encode(url).length, 122);
    assertSquareMatrix(generateQrMatrix(url), 45, "122B preview URL + 64-hex");
  });

  it("encodes the 213-byte max Version 10 capacity and rejects 214 bytes cleanly", () => {
    const maxPayload = "x".repeat(213);
    assertSquareMatrix(generateQrMatrix(maxPayload), 57, "213B max V10");
    assert.throws(
      () => generateQrMatrix("x".repeat(214)),
      /QR payload too long \(214 bytes\)/
    );
  });
});

describe("proxy.ts prefersMarkdown (18 RFC 9110 §12.5.1 cases)", () => {
  const cases = [
    ["null header", null, false],
    ["empty header", "", false],
    ["browser default HTML + */*", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", false],
    ["wildcard only */*", "*/*", false],
    ["text wildcard only text/*", "text/*", false],
    ["exact text/markdown", "text/markdown", true],
    ["case-insensitive TEXT/MARKDOWN;Q=0.8", "TEXT/MARKDOWN;Q=0.8", true],
    ["tie q=1 with markdown first", "text/markdown, text/html", true],
    ["tie q=1 with html first", "text/html, text/markdown", false],
    ["html preferred over markdown;q=0.5", "text/html, text/markdown;q=0.5", false],
    ["markdown;q=0.8 preferred over html;q=0.5", "text/html;q=0.5, text/markdown;q=0.8", true],
    ["*/* preferred over markdown;q=0.1", "*/*, text/markdown;q=0.1", false],
    ["text/*;q=0.9 preferred over markdown;q=0.5", "text/*;q=0.9, text/markdown;q=0.5", false],
    ["specificity tie: text/markdown beats */*", "*/*;q=0.5, text/markdown;q=0.5", true],
    ["specificity tie: text/markdown beats text/*", "text/*;q=0.5, text/markdown;q=0.5", true],
    ["invalid q value text/markdown;q=bad", "text/markdown;q=bad, text/html;q=0.9", false],
    ["explicit exclusion text/markdown;q=0", "text/markdown;q=0", false],
    ["over-precise q value text/markdown;q=1.0001", "text/markdown;q=1.0001", false],
  ];

  assert.equal(cases.length, 18, "Suite must cover exactly 18 RFC 9110 §12.5.1 cases");

  for (const [label, acceptHeader, expected] of cases) {
    it(label, () => {
      assert.equal(prefersMarkdown(acceptHeader), expected);
    });
  }
});

describe("boothStore isValidBoothCode", () => {
  it("accepts valid 32-hex and rejects malformed codes in local mode", () => {
    const prevContainer = process.env.BOOTH_BLOB_CONTAINER_URL;
    const prevKey = process.env.BOOTH_UPLOAD_KEY;
    delete process.env.BOOTH_BLOB_CONTAINER_URL;
    delete process.env.BOOTH_UPLOAD_KEY;

    try {
      const valid32 = "0123456789abcdef0123456789abcdef";
      const valid64 = `${valid32}${valid32}`;
      assert.equal(isValidBoothCode(valid32), true);
      assert.equal(isValidBoothCode(valid64), false);
      assert.equal(isValidBoothCode(`../${valid32.slice(3)}`), false);
      assert.equal(isValidBoothCode(valid32.toUpperCase()), false);
      assert.equal(isValidBoothCode("0123456789abcdef"), false);
      assert.equal(isValidBoothCode(` ${valid32}`), false);
      assert.equal(isValidBoothCode(`${valid32} `), false);
      assert.equal(isValidBoothCode("zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz"), false);
    } finally {
      if (prevContainer === undefined) delete process.env.BOOTH_BLOB_CONTAINER_URL;
      else process.env.BOOTH_BLOB_CONTAINER_URL = prevContainer;
      if (prevKey === undefined) delete process.env.BOOTH_UPLOAD_KEY;
      else process.env.BOOTH_UPLOAD_KEY = prevKey;
    }
  });

  it("accepts valid HMAC-signed 64-hex and rejects tampered/malformed codes in cloud mode", () => {
    const prevContainer = process.env.BOOTH_BLOB_CONTAINER_URL;
    const prevKey = process.env.BOOTH_UPLOAD_KEY;
    process.env.BOOTH_BLOB_CONTAINER_URL = "https://example.blob.core.windows.net/booth";
    process.env.BOOTH_UPLOAD_KEY = "unit-test-only-signing-secret";

    try {
      const signed64 = createBoothCode("test-booth-session-payload");
      assert.match(signed64, /^[a-f0-9]{64}$/);
      assert.equal(isValidBoothCode(signed64), true);

      const tampered = `${signed64.slice(0, -1)}${signed64.endsWith("0") ? "1" : "0"}`;
      assert.equal(isValidBoothCode(tampered), false);
      assert.equal(isValidBoothCode(signed64.slice(0, 32)), false);
      assert.equal(isValidBoothCode(`../${signed64.slice(3)}`), false);
      assert.equal(isValidBoothCode(signed64.toUpperCase()), false);
      assert.equal(isValidBoothCode(signed64.slice(0, 63)), false);
      assert.equal(isValidBoothCode(` ${signed64.slice(0, 63)}`), false);
      assert.equal(isValidBoothCode("g".repeat(64)), false);

      delete process.env.BOOTH_UPLOAD_KEY;
      assert.equal(isValidBoothCode(signed64), false);
    } finally {
      if (prevContainer === undefined) delete process.env.BOOTH_BLOB_CONTAINER_URL;
      else process.env.BOOTH_BLOB_CONTAINER_URL = prevContainer;
      if (prevKey === undefined) delete process.env.BOOTH_UPLOAD_KEY;
      else process.env.BOOTH_UPLOAD_KEY = prevKey;
    }
  });
});

describe("gallery.ts invariants", () => {
  it("getContactEmail() decodes to a valid portfolio email without embedding plaintext in tests", () => {
    const decoded = getContactEmail();
    assert.equal(typeof decoded, "string");
    assert.match(decoded, /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i);
    assert.equal(decoded.split("@")[1], "chakarin.pics");
    assert.equal(siteProfile.contact.email, decoded);
  });

  it("galleryItems contains 71 unique items with unique src paths", () => {
    assert.equal(galleryItems.length, 71);
    assert.equal(new Set(galleryItems.map((item) => item.id)).size, 71);
    assert.equal(new Set(galleryItems.map((item) => item.src)).size, 71);
  });
});

describe("haptics.ts triggerHaptic", () => {
  it("skips navigator.vibrate before user activation and invokes it after activation", () => {
    const prevWindow = globalThis.window;
    const navDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    const calls = [];
    const mockNavigator = {
      vibrate: (pattern) => {
        calls.push(pattern);
        return true;
      },
      userActivation: { hasBeenActive: false },
    };

    Object.defineProperty(globalThis, "window", {
      value: {},
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: mockNavigator,
      configurable: true,
      writable: true,
    });

    try {
      triggerHaptic("light");
      assert.equal(calls.length, 0);

      mockNavigator.userActivation.hasBeenActive = true;
      triggerHaptic("light");
      triggerHaptic("success");
      assert.deepEqual(calls, [8, [10, 40, 15]]);
    } finally {
      if (prevWindow === undefined) {
        delete globalThis.window;
      } else {
        Object.defineProperty(globalThis, "window", {
          value: prevWindow,
          configurable: true,
          writable: true,
        });
      }
      if (navDescriptor) {
        Object.defineProperty(globalThis, "navigator", navDescriptor);
      }
    }
  });
});
