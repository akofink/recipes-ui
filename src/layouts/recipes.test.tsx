import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { Recipes } from "./recipes";

const recipes = ["Apple Pie", "Lentil Soup"].map((name) => ({
  name,
  filename: `${name}.md`,
  imageName: null,
  markdown: "",
}));

function SearchParams() {
  return (
    <output aria-label="Current search parameters">
      {useLocation().search}
    </output>
  );
}

test("explains zero matches and lets users reset the search without losing page size", async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={["/?q=APPLE&size=50"]}>
      <Recipes initialRecipes={recipes} />
      <SearchParams />
    </MemoryRouter>,
  );

  const search = screen.getByRole("searchbox", { name: "Search recipes" });
  expect(screen.getByRole("link", { name: "Apple Pie" })).toBeVisible();
  expect(
    screen.queryByRole("link", { name: "Lentil Soup" }),
  ).not.toBeInTheDocument();

  await user.type(search, "z");
  expect(screen.getByText("No recipes match your search.")).toBeVisible();
  expect(
    screen.queryByRole("link", { name: "Apple Pie" }),
  ).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Clear search" }));
  expect(search).toHaveValue("");
  expect(search).toHaveFocus();
  expect(screen.getByLabelText("Current search parameters")).toHaveTextContent(
    "?size=50",
  );
  expect(screen.getByRole("link", { name: "Apple Pie" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Lentil Soup" })).toBeVisible();
  expect(
    screen.queryByText("No recipes match your search."),
  ).not.toBeInTheDocument();
});

test("shows a distinct message when there are no recipes to browse", () => {
  render(
    <MemoryRouter>
      <Recipes initialRecipes={[]} />
    </MemoryRouter>,
  );

  expect(screen.getByRole("status")).toHaveTextContent(
    "No recipes are available yet.",
  );
  expect(
    screen.queryByRole("button", { name: "Clear search" }),
  ).not.toBeInTheDocument();
});
