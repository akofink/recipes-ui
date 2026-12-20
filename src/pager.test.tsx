import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { Recipes } from "./layouts/recipes";
import { RecipeData } from "./types";

const recipes: RecipeData[] = Array.from({ length: 25 }, (_, i) => ({
  name: `Recipe ${i}`,
  filename: `Recipe ${i}.md`,
  markdown: "",
  html: "",
  imageName: "",
  imageNames: [],
}));

const renderList = () =>
  render(
    <MemoryRouter>
      <Recipes initialRecipes={recipes} initialPageSize={10} />
    </MemoryRouter>,
  );

test("marks the current page in a labelled navigation", async () => {
  renderList();
  const pager = within(
    screen.getByRole("navigation", { name: "Recipe pages" }),
  );
  const current = () =>
    pager
      .getAllByRole("button")
      .filter((b) => b.getAttribute("aria-current") === "page")
      .map((b) => b.textContent);

  expect(current()).toEqual(["1"]);
  await userEvent.click(pager.getByRole("button", { name: "2" }));
  expect(current()).toEqual(["2"]);
});

test("exposes the selected page size as pressed", async () => {
  renderList();
  const sizes = within(screen.getByRole("group", { name: "Recipes per page" }));
  const pressed = () =>
    sizes.getAllByRole("button", { pressed: true }).map((b) => b.textContent);

  expect(pressed()).toEqual(["10"]);
  expect(sizes.getAllByRole("button", { pressed: false })).toHaveLength(2);
  await userEvent.click(sizes.getByRole("button", { name: "20" }));
  expect(pressed()).toEqual(["20"]);
});
