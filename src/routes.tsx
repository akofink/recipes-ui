import { lazy, ReactElement, Suspense, useLayoutEffect, useRef } from "react";
import {
  Outlet,
  isRouteErrorResponse,
  useLocation,
  useNavigationType,
  useRevalidator,
  useRouteError,
} from "react-router";
import { Alert } from "react-bootstrap";
import Navigation from "./layouts/navigation";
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

  const recipe = await findRecipe(filename);
  if (!recipe) {
    throw new Response("Not Found", { status: 404 });
  }
  return null;
};

const RouteError = () => {
  const error = useRouteError();
  const { revalidate, state } = useRevalidator();
  if (isRouteErrorResponse(error) && error.status === 404) {
    return suspense(<NotFound />);
  }
  return (
    <Navigation>
      <Alert variant="danger" className="my-3">
        <p>Failed to load recipes.</p>
        <button
          type="button"
          disabled={state === "loading"}
          onClick={() => void revalidate()}
        >
          Retry
        </button>
      </Alert>
    </Navigation>
  );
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
    errorElement: <RouteError />,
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
