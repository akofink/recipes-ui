import { FC, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Alert, Container, Form, Row, Spinner } from "react-bootstrap";
import RecipeCard from "../components/recipe-card";
import { fetchRecipes } from "../services/recipes";
import { RecipeData } from "../types";
import Navigation from "./navigation";
import { DEFAULT_PAGE_SIZE } from "../constants";

type RecipesProps = {
  initialRecipes?: RecipeData[];
  initialPageSize?: number;
  staticPage?: boolean;
};

const parsePositiveInt = (value: string | null): number | null => {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const Recipes: FC<RecipesProps> = ({
  initialRecipes,
  initialPageSize,
  staticPage = false,
}) => {
  const [recipes, setRecipes] = useState<RecipeData[]>(initialRecipes ?? []);
  const [loading, setLoading] = useState(!initialRecipes);
  const [error, setError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const pagerRef = useRef<HTMLElement>(null);

  // Load recipes on mount. When initialRecipes is provided it is already
  // seeded into state with loading=false, so nothing needs loading here
  // (avoids a synchronous setLoading inside the effect, which the linter flags).
  useEffect(() => {
    if (initialRecipes) return;
    let cancelled = false;
    const loadRecipes = async () => {
      try {
        setLoading(true);
        const data = await fetchRecipes();
        if (cancelled) return;
        setRecipes(data);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError("Failed to load recipes. Please try again later.");
        console.error("Error loading recipes:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadRecipes();
    return () => {
      cancelled = true;
    };
  }, [initialRecipes, loadAttempt]);

  const query = searchParams.get("q") || "";
  const defaultPageSize = initialPageSize ?? DEFAULT_PAGE_SIZE;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter((r) => r.name.toLowerCase().includes(q));
  }, [recipes, query]);

  const totalPages = useMemo(() => {
    const rawSize = parsePositiveInt(searchParams.get("size"));
    const pageSize = rawSize ?? defaultPageSize;
    return Math.max(1, Math.ceil(filtered.length / pageSize));
  }, [filtered.length, searchParams, defaultPageSize]);

  const pageSize = useMemo(() => {
    const rawSize = parsePositiveInt(searchParams.get("size"));
    return rawSize ?? defaultPageSize;
  }, [searchParams, defaultPageSize]);

  const page = useMemo(() => {
    const rawPage = parsePositiveInt(searchParams.get("page"));
    const safePage = rawPage ?? 1;
    return clamp(safePage, 1, totalPages);
  }, [searchParams, totalPages]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const cards = useMemo(
    () =>
      paged.map((r) => <RecipeCard key={r.name} name={r.name} recipe={r} />),
    [paged],
  );

  const updateParams = (updates: {
    q?: string;
    page?: number;
    size?: number;
  }) => {
    const next = new URLSearchParams(searchParams);
    if (updates.q !== undefined) {
      if (updates.q.trim()) {
        next.set("q", updates.q);
      } else {
        next.delete("q");
      }
    }
    if (updates.size !== undefined) {
      if (updates.size !== defaultPageSize) {
        next.set("size", String(updates.size));
      } else {
        next.delete("size");
      }
    }
    if (updates.page !== undefined) {
      if (updates.page !== 1) {
        next.set("page", String(updates.page));
      } else {
        next.delete("page");
      }
    }
    const editingQuery = updates.q !== undefined;
    setSearchParams(next, { replace: editingQuery && query !== "" });
  };

  const goToBoundary = (destination: number) => {
    // The boundary controls become disabled. Move focus to the numbered
    // destination before the browser can drop it back to the body.
    pagerRef.current
      ?.querySelector<HTMLButtonElement>(`[data-page="${destination}"]`)
      ?.focus({ preventScroll: true });
    updateParams({ page: destination });
  };

  const pageSizes = [10, 20, 50];

  const pages = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const numbers = new Set<number>([1, totalPages, page]);
    if (page - 1 > 1) numbers.add(page - 1);
    if (page + 1 < totalPages) numbers.add(page + 1);
    return Array.from(numbers).sort((a, b) => a - b);
  }, [page, totalPages]);

  if (loading) {
    return (
      <Navigation>
        <Container className="text-center py-5">
          <Spinner animation="border" role="status">
            <span className="visually-hidden">Loading recipes...</span>
          </Spinner>
          <div className="mt-2">Loading recipes...</div>
        </Container>
      </Navigation>
    );
  }

  if (error) {
    return (
      <Navigation>
        <Container>
          <Alert variant="danger" className="my-3">
            <Alert.Heading>Oops! Something went wrong</Alert.Heading>
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setLoadAttempt((attempt) => attempt + 1)}
            >
              Retry
            </button>
          </Alert>
        </Container>
      </Navigation>
    );
  }

  return (
    <Navigation>
      <Container>
        <h1>Recipes</h1>
        {!staticPage && (
          <div className="mb-3">
            <Row className="g-2 align-items-end">
              <Form.Group className="col-12 col-md-6 col-lg-5 mx-auto mx-md-0">
                <Form.Control
                  ref={searchInputRef}
                  type="search"
                  aria-label="Search recipes"
                  placeholder="Search recipes..."
                  value={query}
                  onChange={(e) => {
                    const v = e.currentTarget.value;
                    updateParams({ q: v, page: 1 });
                  }}
                />
              </Form.Group>
              <Form.Group className="col-12 col-md-4 text-md-end">
                <div
                  role="group"
                  aria-label="Recipes per page"
                  className="recipe-list-controls d-inline-flex gap-2 flex-wrap align-items-center"
                >
                  {pageSizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      aria-pressed={pageSize === size}
                      className={`btn btn-link btn-sm p-0 text-decoration-none ${
                        pageSize === size
                          ? "text-body fw-semibold"
                          : "text-muted"
                      }`}
                      onClick={() => updateParams({ size, page: 1 })}
                    >
                      {size}
                    </button>
                  ))}
                  <span className="small text-muted">per page</span>
                </div>
              </Form.Group>
            </Row>
          </div>
        )}
        <div className="text-center">
          <div role="status">
            {filtered.length === 0 && (
              <p className="mb-2">
                {query.trim()
                  ? "No recipes match your search."
                  : "No recipes are available yet."}
              </p>
            )}
          </div>
          {filtered.length === 0 && query.trim() && (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => {
                updateParams({ q: "", page: 1 });
                searchInputRef.current?.focus();
              }}
            >
              Clear search
            </button>
          )}
        </div>
        {cards.length > 0 && (
          <Row xs={2} sm={3} md={4} lg={5}>
            {cards}
          </Row>
        )}
        {!staticPage && totalPages > 1 && (
          <nav
            ref={pagerRef}
            aria-label="Recipe pages"
            className="recipe-list-controls d-flex flex-wrap justify-content-center gap-2 mt-3 small"
          >
            <button
              type="button"
              className="btn btn-link btn-sm p-0 text-decoration-none text-muted"
              onClick={() => goToBoundary(1)}
              disabled={page === 1}
            >
              First
            </button>
            <button
              type="button"
              className="btn btn-link btn-sm p-0 text-decoration-none text-muted"
              onClick={() =>
                page === 2 ? goToBoundary(1) : updateParams({ page: page - 1 })
              }
              disabled={page === 1}
            >
              Prev
            </button>
            {pages.map((pageNumber, idx) => {
              const prev = pages[idx - 1];
              const needsEllipsis = prev && pageNumber - prev > 1;
              return (
                <span
                  key={`page-${pageNumber}`}
                  className="d-inline-flex gap-2"
                >
                  {needsEllipsis && <span className="text-muted">…</span>}
                  <button
                    type="button"
                    data-page={pageNumber}
                    aria-current={pageNumber === page ? "page" : undefined}
                    className={`btn btn-link btn-sm p-0 text-decoration-none ${
                      pageNumber === page
                        ? "text-body fw-semibold"
                        : "text-muted"
                    }`}
                    onClick={() => updateParams({ page: pageNumber })}
                  >
                    {pageNumber}
                  </button>
                </span>
              );
            })}
            <button
              type="button"
              className="btn btn-link btn-sm p-0 text-decoration-none text-muted"
              onClick={() =>
                page === totalPages - 1
                  ? goToBoundary(totalPages)
                  : updateParams({ page: page + 1 })
              }
              disabled={page === totalPages}
            >
              Next
            </button>
            <button
              type="button"
              className="btn btn-link btn-sm p-0 text-decoration-none text-muted"
              onClick={() => goToBoundary(totalPages)}
              disabled={page === totalPages}
            >
              Last
            </button>
          </nav>
        )}
      </Container>
    </Navigation>
  );
};
