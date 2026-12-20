import { readFileSync } from "fs";
import { runInThisContext } from "node:vm";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router";
import "./App";
import "./layouts/recipe";
import { Recipes } from "./layouts/recipes";
import routes from "./routes";
import { fetchRecipes, findRecipe } from "./services/recipes";

jest.mock("./services/recipes", () => ({
  fetchRecipes: jest.fn(),
  findRecipe: jest.fn(),
}));

const recipes = Array.from({ length: 21 }, (_, index) => ({
  name: index === 0 ? "Butternut Squash and Apple Soup" : `Recipe ${index}`,
  filename:
    index === 0 ? "Butternut Squash and Apple Soup.md" : `Recipe ${index}.md`,
  imageName: "dish.jpg",
  imageNames: ["dish.jpg"],
  html: "",
  markdown: "",
}));

beforeEach(() => {
  Object.assign(
    globalThis,
    runInThisContext("({ Request, Response, AbortController })"),
  );
});

afterEach(() => jest.restoreAllMocks());

test.each(["/", "/Butternut%20Squash%20and%20Apple%20Soup"])(
  "offers a working retry when recipe data fails to load at %s",
  async (route) => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.mocked(fetchRecipes).mockRejectedValue(new Error("Unavailable"));
    jest.mocked(findRecipe).mockRejectedValue(new Error("Unavailable"));
    const router = createMemoryRouter(routes, { initialEntries: [route] });
    await act(async () => {
      render(<RouterProvider router={router} />);
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to load recipes",
    );
    jest.mocked(fetchRecipes).mockResolvedValue(recipes);
    jest.mocked(findRecipe).mockResolvedValue(recipes[0]);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(recipes[0].name)).toBeInTheDocument();
  },
);

test("a missing recipe still returns the not-found page", async () => {
  jest.mocked(findRecipe).mockResolvedValue(null);
  const router = createMemoryRouter(routes, { initialEntries: ["/Missing"] });
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
  expect(await screen.findByRole("heading", { name: /404/ })).toBeVisible();
});

const renderList = () =>
  render(
    <MemoryRouter>
      <Recipes initialRecipes={recipes} />
    </MemoryRouter>,
  );

test("long card titles wrap instead of being clipped", () => {
  renderList();
  expect(screen.getByRole("link", { name: recipes[0].name })).toBeVisible();
  const css = readFileSync("src/App.css", "utf8");
  expect(css).toMatch(
    /\.recipe-card-title\s*\{[^}]*overflow-wrap:\s*anywhere;/,
  );
  expect(css).not.toMatch(/\.recipe-card-title\s*\{[^}]*white-space:\s*nowrap/);
  expect(css).not.toMatch(/\.recipe-card-body\s*\{[^}]*\sheight:/);
});

test("card images can defer loading offscreen", () => {
  renderList();
  const thumbnails = document.querySelectorAll(".recipe-card-img");
  expect(thumbnails.length).toBeGreaterThan(0);
  thumbnails.forEach((image) =>
    expect(image).toHaveAttribute("loading", "lazy"),
  );
});

test("all pagination and page-size buttons have a minimum target size", () => {
  renderList();
  const controls = [
    screen.getByRole("navigation", { name: "Recipe pages" }),
    screen.getByRole("group", { name: "Recipes per page" }),
  ];
  const style = document.createElement("style");
  style.textContent = readFileSync("src/App.css", "utf8");
  document.head.append(style);
  try {
    controls
      .flatMap((region) => within(region).getAllByRole("button"))
      .forEach((button) => {
        const css = getComputedStyle(button);
        expect(css.minWidth).toBe("24px");
        expect(css.minHeight).toBe("24px");
      });
  } finally {
    style.remove();
  }
});
