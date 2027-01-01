import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { homeArt, variants } from "../src/modules/catalog/home-art.mjs";

await mkdir("public/art/responsive", { recursive: true });
for (const [index, original] of homeArt.entries()) {
  const image = sharp(`public/art/home${index}.webp`);
  const { width, height } = await image.metadata();
  if (width !== original.width || height !== original.height) {
    throw new Error(`Update home-art.mjs for home${index}.webp (${width}x${height})`);
  }
  await Promise.all(variants(index).map(({ width, src }) =>
    image.clone().resize({ width }).webp({ quality: 84, effort: 5 }).toFile("public" + src)
  ));
}
