import {
  sanitizeRecipeHtml,
  withHtmlFromMarkdown,
} from "../scripts/lib/markdown";

test("normalizes cached ingredient and direction headings under the recipe title", async () => {
  const original = {
    name: "Soup",
    filename: "Soup.md",
    imageName: null,
    imageNames: [],
    html: "<h4>Ingredients</h4><h6>Stock</h6><h4>Directions</h4>",
  };
  const normalized = await withHtmlFromMarkdown([original]);
  expect(normalized[0].html).toBe(
    "<h2>Ingredients</h2><h3>Stock</h3><h2>Directions</h2>",
  );
  expect(await withHtmlFromMarkdown(normalized)).toEqual(normalized);
});

describe("sanitizeRecipeHtml", () => {
  test("keeps benign formatting and image markup", () => {
    const html = sanitizeRecipeHtml(
      "<h1>Title</h1><p>Some <strong>bold</strong> and " +
        '<img src="https://example.com/img.png" alt="alt text">.</p>',
    );

    expect(html).toContain("<h1>Title</h1>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain('<img src="https://example.com/img.png"');
  });

  test("strips raw script and iframe tags", () => {
    const html = sanitizeRecipeHtml(
      "Hello<script>alert('xss')</script>" +
        '<iframe src="https://evil.example"></iframe>',
    );

    expect(html).not.toContain("<script");
    expect(html).not.toContain("<iframe");
    expect(html).toContain("Hello");
  });

  test("removes event handlers and dangerous URL schemes from links", () => {
    const html = sanitizeRecipeHtml(
      '<a href="javascript:alert(1)" onclick="evil()">link</a>',
    );

    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("onclick");
    expect(html).toContain(">link</a>");
  });

  test("decodes benign apostrophe entities like the browser would", () => {
    const html = sanitizeRecipeHtml("<p>it&#39;s fine</p>");

    expect(html).toContain("<p>it's fine</p>");
  });
});
