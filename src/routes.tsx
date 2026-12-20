import { lazy, ReactElement, Suspense, useLayoutEffect, useRef } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router";
import { findRecipe } from "./services/recipes";

const App = lazy(() => import("./App"));
const Recipe = lazy(() =>
  import("./layouts/recipe").then((m) => ({ default: m.Recipe })),
);
const NotFound = lazy(() => import("./layouts/not-found"));

const suspense = (el: ReactElement) => (
  <Suspense fallback={<div>Loading…</div>}>{el}</Suspense>
);

const recipeLoader = async ({
  params,
}: {
  params: { fileBasename?: string };
}) => {
  const name = (params.fileBasename || "").replace(/\/$/, "");
  const filename = `${name}.md`;

  try {
    const recipe = await findRecipe(filename);
    if (!recipe) {
      throw new Response("Not Found", { status: 404 });
    }
    return null;
  } catch (error) {
    console.error("Error loading recipe:", error);
    throw new Response("Not Found", { status: 404 });
  }
};

const RouteLayout = () => {
  const { pathname, search } = useLocation();
  const navigationType = useNavigationType();
  const previous = useRef({ pathname, search });
  useLayoutEffect(() => {
    const before = new URLSearchParams(previous.current.search);
    const after = new URLSearchParams(search);
    const changedPage =
      pathname === "/" &&
      before.get("q") === after.get("q") &&
      (before.get("page") !== after.get("page") ||
        before.get("size") !== after.get("size"));
    if (
      navigationType !== "POP" &&
      (previous.current.pathname !== pathname || changedPage)
    ) {
      window.scrollTo(0, 0);
    }
    // Leave Back/Forward restoration to the browser.
    previous.current = { pathname, search };
  }, [pathname, search, navigationType]);
  return <Outlet />;
};

export default [
  {
    element: <RouteLayout />,
    errorElement: suspense(<NotFound />),
    children: [
      {
        index: true,
        element: suspense(<App />),
      },
      {
        path: "/:fileBasename",
        element: suspense(<Recipe />),
        loader: recipeLoader,
      },
    ],
  },
];
