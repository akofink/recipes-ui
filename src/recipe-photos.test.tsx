import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { Recipe } from "./layouts/recipe";
import { RecipeData } from "./types";

const soup: RecipeData = {
  name: "Soup",
  filename: "Soup.md",
  markdown: "Simmer.",
  html: "<p>Simmer.</p>",
  imageName: "bowl.jpg",
  imageNames: ["bowl.jpg"],
};

const renderRecipe = (url = "/Soup") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/:fileBasename"
          element={<Recipe initialRecipe={soup} />}
        />
      </Routes>
    </MemoryRouter>,
  );

test("a photo not listed for the recipe is ignored", () => {
  renderRecipe("/Soup?img=nope.jpg");
  expect(screen.getByRole("heading", { name: "Soup" })).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a listed photo can be opened by a direct link", () => {
  renderRecipe("/Soup?img=bowl.jpg");
  expect(screen.getByRole("dialog", { name: "Soup photo" })).toBeVisible();
});

const dialogGone = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

test.each([
  ["Enter", "{Enter}"],
  ["Space", " "],
])("%s opens a photo and Escape returns focus to it", async (_, key) => {
  const user = userEvent.setup();
  renderRecipe();
  const photo = screen.getByRole("button", { name: "Soup bowl.jpg" });
  photo.focus();

  await user.keyboard(key);
  expect(await screen.findByRole("dialog")).toBeInTheDocument();

  await user.keyboard("{Escape}");
  await dialogGone();
  expect(photo).toHaveFocus();
});

test("the enlarged photo is a button that closes the lightbox", async () => {
  const user = userEvent.setup();
  renderRecipe();
  const photo = screen.getByRole("button", { name: "Soup bowl.jpg" });
  photo.focus();
  await user.keyboard("{Enter}");

  const close = within(await screen.findByRole("dialog")).getByRole("button", {
    name: "Close photo Soup bowl.jpg",
  });
  close.focus();
  await user.keyboard("{Enter}");

  await dialogGone();
  expect(photo).toHaveFocus();
});
