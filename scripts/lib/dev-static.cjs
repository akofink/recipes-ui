// CommonJS so that both Vite's config loader and Jest can load it unchanged.
const { readFileSync, statSync } = require("node:fs");
const { extname, join, resolve, sep } = require("node:path");

/** @type {Record<string, string>} */
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
};

/**
 * @param {string} path
 * @returns {string | undefined}
 */
function findFile(path) {
  const stats = statSync(path, { throwIfNoEntry: false });
  if (stats?.isFile()) return path;
  if (stats?.isDirectory()) return findFile(join(path, "index.html"));
}

// Dev server counterpart of the build's copy into dist/static/.
/** @param {string} generatedDir */
function serveGeneratedStatic(generatedDir) {
  const staticDir = resolve(generatedDir, "static");

  /**
   * @param {import("node:http").IncomingMessage} req
   * @param {import("node:http").ServerResponse} res
   * @param {() => void} next
   */
  return (req, res, next) => {
    const [pathname] = (req.url ?? "").split("?");
    if (!pathname.startsWith("/static/")) return next();

    /** @type {string} */
    let name;
    try {
      name = decodeURIComponent(pathname.slice("/static/".length));
    } catch {
      return next();
    }

    /** @type {string | undefined} */
    let file;
    if (name === "recipes.json") {
      file = findFile(resolve(generatedDir, name));
    } else {
      // Photo variants are generated beside static/, not inside it.
      const root = name.startsWith("images/") ? generatedDir : staticDir;
      // The dev server listens on the network, so stay inside the served dir.
      const path = resolve(root, name);
      const allowed =
        root === staticDir ? staticDir : resolve(generatedDir, "images");
      if (path === allowed || path.startsWith(allowed + sep)) {
        file = findFile(path);
      }
    }
    if (!file) return next();

    res.setHeader(
      "Content-Type",
      contentTypes[extname(file)] ?? "application/octet-stream",
    );
    res.end(readFileSync(file));
  };
}

exports.serveGeneratedStatic = serveGeneratedStatic;
