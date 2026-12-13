/**
 * @jest-environment node
 */
// Intent: close GHSA-c6wh-w8c3-cv3g (glob <= 14.0.5) with pnpm overrides
// without breaking the parts of Jest that load glob.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { createRequire } from "module";
import { tmpdir } from "os";
import path from "path";

// pnpm does not hoist transitive packages, so each one has to be resolved
// through the chain of dependents that actually loads it.
function requireThrough(...chain: string[]) {
  return chain.reduce(
    (from, name) => createRequire(from.resolve(name)),
    createRequire(__filename),
  );
}

let root: string;

function write(file: string) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), "");
}

beforeEach(() => {
  // The advisory is triggered by braces in the folder name.
  root = mkdtempSync(path.join(tmpdir(), "recipes{7,8}-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

test("Jest's glob honors an absolute ignore rule under a folder with braces", () => {
  write("keep.txt");
  write("skip.log");
  const { globSync } = requireThrough(
    "jest",
    "jest-cli",
    "jest-config",
  )("glob");

  expect(globSync("*", { cwd: root, root, ignore: ["/skip.log"] })).toEqual([
    "keep.txt",
  ]);
});

test("Jest coverage can discover source files", () => {
  write("App.tsx");
  write("App.test.tsx");
  write("node_modules/react/index.js");
  const TestExclude = requireThrough(
    "babel-jest",
    "babel-plugin-istanbul",
  )("test-exclude");

  expect(new TestExclude({ cwd: root }).globSync()).toEqual(["App.tsx"]);
});
