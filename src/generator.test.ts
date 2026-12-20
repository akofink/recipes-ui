import { diffChanges, fullGeneration, run } from "../scripts/lib/generate";
import { writeRecipes, writeMeta } from "../scripts/lib/io";
import {
  compareCommits,
  fetchMarkdown,
  latestCommitShaForPath,
  listImagesFor,
  listRecipes,
} from "../scripts/lib/github";

jest.mock("../scripts/lib/github", () => ({
  branchHeadSha: jest.fn(),
  compareCommits: jest.fn(),
  fetchMarkdown: jest.fn(),
  latestCommitShaForPath: jest.fn(),
  listImagesFor: jest.fn(),
  listRecipes: jest.fn(),
}));
jest.mock("../scripts/lib/io", () => ({
  fileExists: jest.fn(() => false),
  readLocalMeta: jest.fn(() => null),
  readLocalRecipes: jest.fn(() => null),
  writeRecipes: jest.fn(),
  writeMeta: jest.fn(),
}));
jest.mock("../scripts/lib/ssr", () => ({ writeStatic: jest.fn() }));
jest.mock("../scripts/lib/markdown", () => ({
  ...jest.requireActual("../scripts/lib/markdown"),
  markdownToHtml: jest.fn(async (markdown: string) => `<h1>${markdown}</h1>`),
}));

const mockedCompareCommits = jest.mocked(compareCommits);
const mockedFetchMarkdown = jest.mocked(fetchMarkdown);
const mockedListImagesFor = jest.mocked(listImagesFor);
const mockedListRecipes = jest.mocked(listRecipes);

test("rejects compare responses without file lists", async () => {
  mockedCompareCommits
    .mockResolvedValueOnce({ files: [{ filename: "recipes/new.md" }] })
    .mockResolvedValueOnce({});

  await expect(diffChanges("old", "old", "new", "new")).rejects.toThrow(
    "complete file list",
  );
});

test("rejects compare responses at GitHub's file truncation limit", async () => {
  mockedCompareCommits
    .mockResolvedValueOnce({
      files: Array.from({ length: 300 }, (_, index) => ({
        filename: `recipes/recipe-${index}.md`,
      })),
    })
    .mockResolvedValueOnce({ files: [] });

  await expect(diffChanges("old", "old", "new", "new")).rejects.toThrow(
    "complete file list",
  );
});

test("a failed photo listing cannot publish incomplete recipes or mark them current", async () => {
  jest.mocked(latestCommitShaForPath).mockResolvedValue("new");
  mockedCompareCommits.mockResolvedValue({
    files: [{ filename: "recipes/Miso Soup.md", status: "added" }],
  });
  mockedListRecipes.mockResolvedValue([
    { filename: "Miso Soup.md", name: "Miso Soup" },
  ]);
  mockedFetchMarkdown.mockResolvedValue("# Miso Soup");
  mockedListImagesFor.mockRejectedValue(new Error("Rate limited (HTTP 403)"));

  await expect(run()).rejects.toThrow("Rate limited (HTTP 403)");
  expect(writeRecipes).not.toHaveBeenCalled();
  expect(writeMeta).not.toHaveBeenCalled();

  mockedListImagesFor.mockResolvedValue(["miso.jpg"]);
  await run();
  expect(writeRecipes).toHaveBeenCalledWith([
    expect.objectContaining({ imageNames: ["miso.jpg"] }),
  ]);
  expect(writeMeta).toHaveBeenCalledTimes(1);
});

test("full generation uses only recipes in the upstream directory", async () => {
  mockedListRecipes.mockResolvedValue([
    { filename: "renamed.md", name: "renamed" },
  ]);
  mockedFetchMarkdown.mockResolvedValue("# Renamed");
  mockedListImagesFor.mockResolvedValue(["finished.jpg"]);

  await expect(fullGeneration()).resolves.toEqual([
    expect.objectContaining({
      filename: "renamed.md",
      name: "renamed",
      imageName: "finished.jpg",
      markdown: "# Renamed",
    }),
  ]);
});
