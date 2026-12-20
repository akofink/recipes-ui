import fs from "fs";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { Recipes } from "./layouts/recipes";
import type { RecipeData } from "./types";

const recipes: RecipeData[] = Array.from({ length: 21 }, (_, index) => ({
  name: `Recipe ${index + 1}`,
  filename: `Recipe ${index + 1}.md`,
  imageName: "dish.jpg",
  imageNames: ["dish.jpg"],
  html: "",
  markdown: "",
}));

const renderList = () =>
  render(
    <MemoryRouter>
      <Recipes initialRecipes={recipes} />
    </MemoryRouter>,
  );

test("the document declares its language", () => {
  expect(fs.readFileSync("index.html", "utf8")).toMatch(/<html lang="en">/);
});

test("the list provides a main landmark and top-level heading", () => {
  renderList();
  expect(screen.getAllByRole("main")).toHaveLength(1);
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(
    screen.getByRole("heading", { name: "Recipe 1", level: 2 }),
  ).toBeVisible();
});

test("the card photo is decorative and does not duplicate the link name", () => {
  renderList();
  const card = screen.getByRole("link", { name: "Recipe 1" });
  expect(card.querySelector("img")).toHaveAttribute("alt", "");
});

test("the card focus outline is drawn on the unclipped card exterior", () => {
  expect(fs.readFileSync("src/App.css", "utf8")).toMatch(
    /\.recipe-card:has\(a:focus-visible\)\s*\{[^}]*outline:\s*2px solid [^;]+;/,
  );
});

test("Next keeps focus in the pager when it reaches the last page", async () => {
  renderList();
  screen.getByRole("button", { name: "Next" }).focus();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "2" })).toHaveFocus();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
});
