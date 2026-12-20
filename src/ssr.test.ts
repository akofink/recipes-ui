/** @jest-environment node */

import fs from "fs";
import path from "path";
import type { Recipe } from "../scripts/lib/types";

jest.mock("../scripts/lib/io", () => ({
  STATIC_DIR: `${process.env.TMPDIR || "/tmp"}/recipes-ui-ssr-${process.pid}`,
}));

import { rewriteLocalLinksToStatic, writeStatic } from "../scripts/lib/ssr";

const mockStaticDir = `${process.env.TMPDIR || "/tmp"}/recipes-ui-ssr-${process.pid}`;

function recipe(name: string): Recipe {
  return {
    name,
    filename: `${name}.md`,
    imageName: null,
    imageNames: [],
    markdown: `# ${name}`,
    html: `<h1>${name}</h1>`,
  };
}

afterEach(async () => {
  await fs.promises.rm(mockStaticDir, { recursive: true, force: true });
  await fs.promises.rm(`${mockStaticDir}.tmp`, {
    recursive: true,
    force: true,
  });
});

test("replaces static output so deleted and renamed recipes do not remain", async () => {
  await writeStatic([recipe("old-name")]);
  await writeStatic([recipe("new-name")]);

  await expect(
    fs.promises.access(path.join(mockStaticDir, "old-name", "index.html")),
  ).rejects.toThrow();
  await expect(
    fs.promises.readFile(
      path.join(mockStaticDir, "new-name", "index.html"),
      "utf8",
    ),
  ).resolves.toContain("new-name");
  await expect(
    Promise.all([
      fs.promises.readFile(path.join(mockStaticDir, "index.html"), "utf8"),
      fs.promises.readFile(
        path.join(mockStaticDir, "bootstrap.min.css"),
        "utf8",
      ),
    ]),
  ).resolves.toEqual([
    expect.stringContaining("/static/bootstrap.min.css"),
    expect.stringMatching(/.+/),
  ]);
});

test("static pages do not render controls that require JavaScript", async () => {
  await writeStatic([
    { ...recipe("Soup"), imageName: "bowl.jpg", imageNames: ["bowl.jpg"] },
  ]);
  const index = await fs.promises.readFile(
    path.join(mockStaticDir, "index.html"),
    "utf8",
  );
  const detail = await fs.promises.readFile(
    path.join(mockStaticDir, "Soup", "index.html"),
    "utf8",
  );
  expect(index).not.toContain('type="search"');
  expect(index).not.toContain("<button");
  expect(detail).not.toContain("<button");
  expect(detail).toMatch(/<a\b[^>]*\shref="[^"]+\/bowl\.jpg"/);
});

test("keeps existing output when rendering fails", async () => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  await writeStatic([recipe("existing")]);
  const invalidRecipe = recipe("invalid");
  invalidRecipe.name = Symbol("invalid") as unknown as string;

  await expect(writeStatic([invalidRecipe])).rejects.toThrow();
  await expect(
    fs.promises.access(path.join(mockStaticDir, "existing", "index.html")),
  ).resolves.toBeUndefined();
});

test("static pages do not preload or mis-rewrite the favicon", async () => {
  await writeStatic([recipe("Soup")]);
  for (const page of ["index.html", path.join("Soup", "index.html")]) {
    const html = await fs.promises.readFile(
      path.join(mockStaticDir, page),
      "utf8",
    );
    expect(html).not.toContain("/static/favicon");
    expect(html).not.toMatch(/<link\b[^>]*favicon/);
  }
});

test("rewrites only anchor links to static page paths", () => {
  expect(
    rewriteLocalLinksToStatic(
      '<a class="x" href="/Soup">s</a><link rel="preload" href="/logo.svg"/><area href="/map.png"/>',
    ),
  ).toBe(
    '<a class="x" href="/static/Soup/">s</a><link rel="preload" href="/logo.svg"/><area href="/map.png"/>',
  );
});
