import sharp from "sharp";

const JPEG_PREFIX = "data:image/jpeg;base64,";
export const MAX_PHOTO_BYTES = 700_000;
export const MAX_PHOTO_DIMENSION = 1000;
const MAX_PHOTO_PIXELS = MAX_PHOTO_DIMENSION * MAX_PHOTO_DIMENSION;
const MAX_DATA_URL_LENGTH = JPEG_PREFIX.length + 4 * Math.ceil(MAX_PHOTO_BYTES / 3);

export async function validatePhotoDataUrl(dataUrl) {
  if (typeof dataUrl !== "string" || dataUrl.length > MAX_DATA_URL_LENGTH || !dataUrl.startsWith(JPEG_PREFIX)) {
    throw new Error("Photo must be a JPEG within the upload size limit.");
  }
  const encoded = dataUrl.slice(JPEG_PREFIX.length);
  if (!encoded || encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new Error("Photo data is malformed.");
  }
  const buffer = Buffer.from(encoded, "base64");
  if (buffer.length === 0 || buffer.length > MAX_PHOTO_BYTES || buffer.toString("base64") !== encoded) {
    throw new Error("Photo exceeds the upload size limit or has malformed data.");
  }

  let metadata;
  try {
    metadata = await sharp(buffer, { failOn: "error", limitInputPixels: MAX_PHOTO_PIXELS }).metadata();
  } catch {
    throw new Error("Photo is corrupt or unsupported.");
  }
  if (metadata.format !== "jpeg") throw new Error("Photo content must be JPEG.");
  if (!metadata.width || !metadata.height || metadata.width > MAX_PHOTO_DIMENSION || metadata.height > MAX_PHOTO_DIMENSION) {
    throw new Error("Photo dimensions must not exceed 1000×1000 pixels.");
  }
  if (metadata.width * metadata.height > MAX_PHOTO_PIXELS) {
    throw new Error("Photo has excessive dimensions.");
  }

  try {
    const decoded = await sharp(buffer, { failOn: "error", limitInputPixels: MAX_PHOTO_PIXELS })
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (decoded.info.width !== metadata.width || decoded.info.height !== metadata.height) {
      throw new Error("Decoded photo dimensions do not match.");
    }
  } catch {
    throw new Error("Photo is corrupt or unsupported.");
  }
  return { width: metadata.width, height: metadata.height, bytes: buffer.length };
}

export function photoResponse(image) {
  const match = /^data:(image\/jpeg);base64,(.+)$/.exec(image || "");
  if (!match) return Response.redirect(image, 302);
  return new Response(Buffer.from(match[2], "base64"), {
    headers: { "Content-Type": match[1], "Cache-Control": "public, max-age=3600" },
  });
}
