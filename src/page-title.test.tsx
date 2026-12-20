/**
 * @jest-environment-options {"url": "https://recipes.akofink.com/"}
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { Recipe } from "./layouts/recipe";
import { Recipes } from "./layouts/recipes";
import { RecipeData } from "./types";

const soup: RecipeData = {
  name: "Tomato Soup",
  filename: "Tomato Soup.md",
  markdown: "Simmer.",
  html: "<p>Simmer.</p>",
  imageName: "",
  imageNames: [],
};

const gtag = jest.fn();

beforeEach(() => {
  document.title = "Recipes";
  Object.assign(window, { gtag });
});

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<Recipes initialRecipes={[soup]} />} />
        <Route
          path="/:fileBasename"
          element={<Recipe initialRecipe={soup} />}
        />
      </Routes>
    </MemoryRouter>,
  );

const loggedTitles = () =>
  gtag.mock.calls.map(([, , params]) => params.page_title);

test("names the tab and the page view after the open recipe", () => {
  renderAt("/Tomato%20Soup");

  expect(document.title).toBe("Tomato Soup – Recipes");
  expect(loggedTitles()).toEqual(["Tomato Soup – Recipes"]);
});

test("restores the list title when returning to the list", async () => {
  renderAt("/Tomato%20Soup");

  await userEvent.click(screen.getByRole("link", { name: /akRecipes/ }));

  expect(document.title).toBe("Recipes");
  expect(loggedTitles()).toEqual(["Tomato Soup – Recipes", "Recipes"]);
});
