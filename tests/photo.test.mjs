import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { MAX_PHOTO_BYTES, validatePhotoDataUrl, photoResponse } from "../lib/photo.js";

const dataUrl = (buffer, mime = "image/jpeg") => `data:${mime};base64,${buffer.toString("base64")}`;
const jpeg = async (width, height) => sharp({
  create: { width, height, channels: 3, background: { r: 150, g: 100, b: 80 } },
}).jpeg().toBuffer();
function jpegOfSize(input, target) {
  const chunks = [input.subarray(0, -2)];
  let remaining = target - input.length;
  assert.ok(input.subarray(-2).equals(Buffer.from([0xff, 0xd9])));
  assert.ok(remaining >= 0);
  while (remaining > 0) {
    let length = Math.min(remaining, 65537);
    const tail = remaining - length;
    if (tail > 0 && tail < 4) length -= 4 - tail;
    assert.ok(length >= 4);
    const comment = Buffer.alloc(length);
    comment[0] = 0xff;
    comment[1] = 0xfe;
    comment.writeUInt16BE(length - 2, 2);
    chunks.push(comment);
    remaining -= length;
  }
  chunks.push(input.subarray(-2));
  return Buffer.concat(chunks);
}

test("accepts a valid JPEG up to 1000 pixels", async () => {
  const buffer = await jpeg(1000, 1000);
  const photo = await validatePhotoDataUrl(dataUrl(buffer));
  assert.deepEqual(photo, { width: 1000, height: 1000, bytes: buffer.length });
});

test("accepts low-resolution JPEGs without requiring upscaling", async () => {
  const photo = await validatePhotoDataUrl(dataUrl(await jpeg(120, 120)));
  assert.equal(photo.width, 120);
  assert.equal(photo.height, 120);
});

test("rejects a genuinely truncated JPEG", async () => {
  const valid = await jpeg(256, 256);
  await assert.rejects(validatePhotoDataUrl(dataUrl(valid.subarray(0, -2))), /corrupt or unsupported/i);
});

test("rejects malformed base64 data", async () => {
  await assert.rejects(validatePhotoDataUrl("data:image/jpeg;base64,%%%"), /malformed/i);
});

test("rejects a JPEG MIME prefix containing PNG bytes", async () => {
  const png = await sharp({
    create: { width: 40, height: 40, channels: 3, background: { r: 20, g: 80, b: 140 } },
  }).png().toBuffer();
  await assert.rejects(validatePhotoDataUrl(dataUrl(png)), /content must be JPEG/i);
});

test("accepts a JPEG at the exact decoded payload limit", async () => {
  const exact = jpegOfSize(await jpeg(1000, 1000), MAX_PHOTO_BYTES);
  const photo = await validatePhotoDataUrl(dataUrl(exact));
  assert.equal(photo.bytes, MAX_PHOTO_BYTES);
});

test("rejects a JPEG one byte over the decoded payload limit", async () => {
  const oversized = jpegOfSize(await jpeg(1000, 1000), MAX_PHOTO_BYTES + 1);
  await assert.rejects(validatePhotoDataUrl(dataUrl(oversized)), /size limit/i);
});

test("rejects dimensions above the one-million-pixel limit", async () => {
  await assert.rejects(validatePhotoDataUrl(dataUrl(await jpeg(1001, 1000))), /corrupt or unsupported/i);
});

test("rejects external photo URLs outside the approved provider allowlist", async () => {
  const response = await photoResponse("https://images.example.com/provider-photo.jpg");
  assert.equal(response.status, 415);
});

test("proxies approved external provider photos through the safe photo response", async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = "";
  globalThis.fetch = async (url) => {
    requestedUrl = String(url);
    return new Response(Buffer.from([0xff, 0xd8, 0xff, 0xd9]), {
      status: 200,
      headers: { "content-type": "image/jpeg" },
    });
  };
  try {
    const url = "https://media.licdn.com/provider-photo.jpg";
    const response = await photoResponse(url);
    assert.equal(requestedUrl, url);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/jpeg");
    assert.equal((await response.arrayBuffer()).byteLength, 4);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
