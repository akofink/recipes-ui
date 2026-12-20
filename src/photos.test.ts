/** @jest-environment node */
import { createHash } from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import sharp from "sharp";
import { buildPhotos } from "../scripts/lib/photos";

const blobSha = (data: Buffer) =>
  createHash("sha1").update(`blob ${data.length}\0`).update(data).digest("hex");

const recipe = {
  name: "Soup",
  filename: "Soup.md",
  imageName: "bowl.jpg",
  imageNames: ["bowl.jpg"],
};

let dir: string;
let jpeg: Buffer;

beforeAll(async () => {
  jpeg = await sharp({
    create: { width: 800, height: 400, channels: 3, background: "#c60" },
  })
    .jpeg()
    .toBuffer();
});
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "photos-"));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const source = (data = jpeg) => ({
  blobs: new Map([["images/Soup/bowl.jpg", blobSha(jpeg)]]),
  download: jest.fn(async () => data),
});

test("writes webp variants without upscaling and records dimensions", async () => {
  const [built] = await buildPhotos([recipe], source(), dir);
  const photo = built.photos!["bowl.jpg"];
  expect(photo).toEqual({
    key: `${blobSha(jpeg)}-v1`,
    width: 800,
    height: 400,
    widths: [320, 640, 800],
  });
  const meta = await sharp(path.join(dir, `${photo.key}-320.webp`)).metadata();
  expect(meta).toMatchObject({ format: "webp", width: 320, height: 160 });
});

test("unchanged photos are not downloaded again", async () => {
  const first = await buildPhotos([recipe], source(), dir);
  const again = source();
  await expect(buildPhotos([recipe], again, dir)).resolves.toEqual(first);
  expect(again.download).not.toHaveBeenCalled();
});

test("removes variants no recipe uses", async () => {
  fs.writeFileSync(path.join(dir, "old-v1-320.webp"), "old");
  await buildPhotos([recipe], source(), dir);
  expect(fs.existsSync(path.join(dir, "old-v1-320.webp"))).toBe(false);
});

test.each([
  [
    "a download fails",
    { download: () => Promise.reject(new Error("HTTP 500")) },
    "HTTP 500",
  ],
  [
    "the bytes are stale",
    { download: async () => Buffer.from("old") },
    "does not match",
  ],
  ["a photo is missing upstream", { blobs: new Map() }, "not found upstream"],
])("fails when %s", async (_, override, message) => {
  await expect(
    buildPhotos([recipe], { ...source(), ...override }, dir),
  ).rejects.toThrow(message);
});
