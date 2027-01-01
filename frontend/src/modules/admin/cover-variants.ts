import "server-only";
import sharp from "sharp";

// Keep image decoding on the authenticated server, outside the browser bundle.
export async function addCoverVariants(body: FormData, file: File) {
  const image = sharp(await file.arrayBuffer(), { limitInputPixels: 36_000_000 });
  const { format } = await image.metadata();
  if (!format || !["jpeg", "png", "webp"].includes(format) || file.type !== "image/" + format) {
    throw new Error("Invalid cover");
  }

  // Standardize covers to the same portrait ratio while keeping upload memory bounded.
  for (const [name, width, height] of [
    ["thumbnail", 240, 360],
    ["medium", 480, 720],
    ["large", 800, 1200],
  ] as const) {
    const bytes = await image.clone().rotate()
      .resize({ width, height, fit: "cover", position: "attention" })
      .webp({ quality: 84 })
      .toBuffer();
    body.set(name, new Blob([new Uint8Array(bytes)], { type: "image/webp" }), name + ".webp");
  }
}

export async function optimizePreviewImage(body: FormData, file: File) {
  const image = sharp(await file.arrayBuffer(), { limitInputPixels: 36_000_000 });
  const { format } = await image.metadata();
  if (!format || !["jpeg", "png", "webp"].includes(format) || file.type !== "image/" + format) {
    throw new Error("Invalid preview image");
  }
  const bytes = await image.rotate()
    .resize({ width: 1600, height: 2400, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 86, effort: 6 })
    .toBuffer();
  body.set("file", new Blob([new Uint8Array(bytes)], { type: "image/webp" }), "preview.webp");
}
