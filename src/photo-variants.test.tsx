import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import RecipeCard from "./components/recipe-card";
import { Recipe } from "./layouts/recipe";
import { RecipeData } from "./types";

const soup: RecipeData = {
  name: "Miso Soup",
  filename: "Miso Soup.md",
  markdown: "Simmer.",
  html: "<p>Simmer.</p>",
  imageName: "my bowl.jpg",
  imageNames: ["my bowl.jpg"],
  photos: {
    "my bowl.jpg": {
      key: "abc-v1",
      width: 3000,
      height: 2000,
      widths: [320, 640, 960],
    },
  },
};

const srcSet =
  "/static/images/abc-v1-320.webp 320w, /static/images/abc-v1-640.webp 640w, /static/images/abc-v1-960.webp 960w";
const original =
  "https://raw.githubusercontent.com/akofink/recipes-md/main/images/Miso Soup/my bowl.jpg";

const renderRecipe = (url: string) =>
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

const expectVariants = (img: Element | null) => {
  expect(img).toHaveAttribute("srcset", srcSet);
  expect(img).toHaveAttribute("src", "/static/images/abc-v1-640.webp");
  expect(img).toHaveAttribute("sizes");
  expect(img).toHaveAttribute("width", "3000");
  expect(img).toHaveAttribute("height", "2000");
};

test("a list card requests resized variants", () => {
  const { container } = render(
    <MemoryRouter>
      <RecipeCard name={soup.name} recipe={soup} />
    </MemoryRouter>,
  );
  expectVariants(container.querySelector("img"));
});

test("the recipe view requests resized variants", () => {
  renderRecipe("/Miso%20Soup");
  expectVariants(screen.getByRole("img", { name: "Miso Soup my bowl.jpg" }));
});

test("an opened photo loads the original", () => {
  renderRecipe("/Miso%20Soup?img=my%20bowl.jpg");
  const img = within(screen.getByRole("dialog")).getByRole("img");
  expect(img).toHaveAttribute("src", original);
  expect(img).not.toHaveAttribute("srcset");
});
