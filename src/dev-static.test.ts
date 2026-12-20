/**
 * @jest-environment node
 */
// The dev server has to serve the same /static/ files the build copies into
// dist/static/, instead of answering with the app's index.html.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { createServer, Server } from "http";
import { AddressInfo } from "net";
import { tmpdir } from "os";
import path from "path";

import { serveGeneratedStatic } from "../scripts/lib/dev-static.cjs";

let root: string;
let server: Server;
let origin: string;

function write(file: string, content: string) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), content);
}

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "dev-static-"));
  write("recipes.json", "[]");
  write("meta.json", "{}");
  write("static/index.html", "<p>list</p>");
  write("images/abc-v1-320.webp", "webp");
  write("static/bootstrap.min.css", "body{}");
  write("static/Banana Bread/index.html", "<p>bread</p>");

  const middleware = serveGeneratedStatic(root);
  server = createServer((req, res) =>
    middleware(req, res, () => res.end("app")),
  );
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
  rmSync(root, { recursive: true, force: true });
});

async function get(url: string) {
  const response = await fetch(origin + url);
  return {
    status: response.status,
    type: response.headers.get("content-type"),
    body: await response.text(),
  };
}

test.each([
  ["/static/recipes.json", "application/json", "[]"],
  ["/static/recipes.json?v=1", "application/json", "[]"],
  ["/static/", "text/html", "<p>list</p>"],
  ["/static/bootstrap.min.css", "text/css", "body{}"],
  ["/static/Banana%20Bread/", "text/html", "<p>bread</p>"],
  ["/static/Banana%20Bread", "text/html", "<p>bread</p>"],
])("serves %s", async (url, type, body) => {
  expect(await get(url)).toEqual({
    status: 200,
    type: `${type}; charset=utf-8`,
    body,
  });
});

test.each([
  "/",
  "/recipes/Banana%20Bread",
  "/static/missing",
  "/static/%E0%A4%A",
  "/static/..%2Fmeta.json",
])("leaves %s to the app", async (url) => {
  expect((await get(url)).body).toBe("app");
});

test("serves the photo variants from beside static/", async () => {
  await expect(get("/static/images/abc-v1-320.webp")).resolves.toMatchObject({
    status: 200,
    type: "image/webp",
  });
});
