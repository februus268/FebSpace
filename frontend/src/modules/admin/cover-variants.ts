import "server-only";
import sharp from "sharp";

// Keep image decoding on the authenticated server, outside the browser bundle.
export async function addCoverVariants(body: FormData, file: File) {
  const image = sharp(await file.arrayBuffer(), { limitInputPixels: 36_000_000 });
  const { format } = await image.metadata();
  if (!format || !["jpeg", "png", "webp"].includes(format) || file.type !== "image/" + format) {
    throw new Error("Invalid cover");
  }

  // Generate one at a time to limit peak memory on the upload worker.
  for (const [name, width] of [["thumbnail", 240], ["medium", 720], ["large", 1600]] as const) {
    const bytes = await image.clone().rotate()
      .resize({ width, height: width, fit: "inside", withoutEnlargement: true })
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
