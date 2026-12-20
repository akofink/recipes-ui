import { runInThisContext } from "node:vm";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
// Transform the lazy route modules before starting the timed interactions.
import "./App";
import "./layouts/recipe";
import routes from "./routes";
import { RecipeData } from "./types";

const recipes: RecipeData[] = Array.from({ length: 60 }, (_, index) => {
  const name = index === 0 ? "Soup" : `Recipe ${index}`;
  return {
    name,
    filename: `${name}.md`,
    markdown: "Simmer.",
    html: "<p>Simmer.</p>",
    imageName: "bowl.jpg",
    imageNames: ["bowl.jpg"],
  };
});

beforeEach(() => {
  // jsdom lacks Request; use Node's matching Fetch and abort globals.
  Object.assign(globalThis, runInThisContext("({ Request, AbortController })"));
  jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => recipes,
  });
});

afterEach(() => jest.restoreAllMocks());

const renderList = async () => {
  const router = createMemoryRouter(routes, { initialEntries: ["/"] });
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
  await screen.findByRole("link", { name: "Soup" });
  return router;
};

test.each(["recipe", "page"])(
  "scrolls to the top on opening a new %s",
  async (target) => {
    const scrollTo = jest.mocked(window.scrollTo);
    const router = await renderList();
    scrollTo.mockClear();
    if (target === "recipe") {
      await userEvent.click(screen.getByRole("link", { name: "Soup" }));
      await screen.findByRole("heading", { name: "Soup", level: 1 });
    } else {
      await userEvent.click(screen.getByRole("button", { name: "Next" }));
      expect(
        screen.queryByRole("link", { name: "Soup" }),
      ).not.toBeInTheDocument();
    }
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
    scrollTo.mockClear();
    await act(() => router.navigate(-1));
    expect(scrollTo).not.toHaveBeenCalled();
  },
);

test("one Back leaves an incremental search", async () => {
  const router = await renderList();
  const input = screen.getByRole("searchbox");
  await userEvent.type(input, "soup");
  expect(router.state.location.search).toBe("?q=soup");
  await act(() => router.navigate(-1));
  expect(input).toHaveValue("");
});

test("Back leaves the recipe after closing an opened photo", async () => {
  const router = await renderList();
  await userEvent.click(screen.getByRole("link", { name: "Soup" }));
  await userEvent.click(
    await screen.findByRole("button", { name: "Soup bowl.jpg" }),
  );
  expect(await screen.findByRole("dialog")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  expect(router.state.location.search).toBe("");
  await act(() => router.navigate(-1));
  expect(router.state.location.pathname).toBe("/");
});
