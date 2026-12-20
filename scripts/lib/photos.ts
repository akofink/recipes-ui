/**
 * Resize recipe photos into WebP variants at build time.
 *
 * Variants are named after the upstream git blob SHA, so an unchanged photo is
 * reused from the cached src/generated/ directory and a replaced one gets a new
 * URL. Any missing, unreadable or mismatched photo throws, failing the build.
 */
import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import sharp from "sharp";
import type { Photo, Recipe } from "./types";

// Card thumbnails are at most ~250 CSS px wide and recipe view photos ~400, so
// these cover 1x through 3x screens.
const WIDTHS = [320, 640, 960];
const QUALITY = 75;
// Bump when WIDTHS or the encoding changes, to regenerate cached variants.
const VERSION = "v1";

export type PhotoSource = {
  /** Upstream git blob SHA by repository path, e.g. images/Soup/bowl.jpg. */
  blobs: Map<string, string>;
  download: (repoPath: string) => Promise<Buffer>;
};

const variantFile = (key: string, width: number) => `${key}-${width}.webp`;

function readCached(dir: string, key: string): Photo | null {
  try {
    const photo = JSON.parse(
      fs.readFileSync(path.join(dir, `${key}.json`), "utf8"),
    ) as Photo;
    const complete = photo.widths.every((width) =>
      fs.existsSync(path.join(dir, variantFile(key, width))),
    );
    return complete ? photo : null;
  } catch {
    return null;
  }
}

async function resize(data: Buffer, dir: string, key: string): Promise<Photo> {
  const { autoOrient } = await sharp(data).metadata();
  const { width, height } = autoOrient;
  const widths = Array.from(new Set(WIDTHS.map((w) => Math.min(w, width))));
  for (const target of widths) {
    await sharp(data)
      .autoOrient()
      .resize({ width: target })
      .webp({ quality: QUALITY })
      .toFile(path.join(dir, variantFile(key, target)));
  }
  const photo = { key, width, height, widths };
  // Written last: its presence marks the variants as complete.
  await fs.promises.writeFile(
    path.join(dir, `${key}.json`),
    JSON.stringify(photo),
  );
  return photo;
}

async function buildPhoto(
  repoPath: string,
  source: PhotoSource,
  dir: string,
): Promise<Photo> {
  const sha = source.blobs.get(repoPath);
  if (!sha) throw new Error(`Photo ${repoPath} was not found upstream.`);
  const key = `${sha}-${VERSION}`;
  const cached = readCached(dir, key);
  if (cached) return cached;

  const data = await source.download(repoPath);
  const actual = createHash("sha1")
    .update(`blob ${data.length}\0`)
    .update(data)
    .digest("hex");
  if (actual !== sha) {
    throw new Error(`Downloaded ${repoPath} does not match upstream.`);
  }
  return resize(data, dir, key);
}

/**
 * Return the recipes with `photos` filled in, leaving `dir` holding exactly the
 * variants they use.
 */
export async function buildPhotos(
  recipes: Recipe[],
  source: PhotoSource,
  dir: string,
): Promise<Recipe[]> {
  await fs.promises.mkdir(dir, { recursive: true });
  const used = new Set<string>();
  const out: Recipe[] = [];
  for (const recipe of recipes) {
    const photos: Record<string, Photo> = {};
    for (const image of recipe.imageNames) {
      const photo = await buildPhoto(
        `images/${recipe.name}/${image}`,
        source,
        dir,
      );
      photos[image] = photo;
      used.add(`${photo.key}.json`);
      for (const width of photo.widths) {
        used.add(variantFile(photo.key, width));
      }
    }
    out.push({ ...recipe, photos });
  }
  for (const file of await fs.promises.readdir(dir)) {
    if (!used.has(file)) await fs.promises.rm(path.join(dir, file));
  }
  return out;
}
