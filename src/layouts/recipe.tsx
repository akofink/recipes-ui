import { useState, useEffect } from "react";
// Markdown pre-rendered in build step; use 'html' for rendering
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import Navigation from "./navigation";
import { Row, Col, Modal, Spinner, Alert } from "react-bootstrap";
import { originalUrl, thumbnail } from "../photos";
import { findRecipe } from "../services/recipes";
import { RecipeData } from "../types";

export const EDIT_BASE_URL =
  "https://github.com/akofink/recipes-md/edit/main/recipes";

// A photo wrapped in a button: keyboard operable without button chrome.
const PHOTO_BUTTON_STYLE = {
  display: "block",
  width: "100%",
  padding: 0,
  border: 0,
  background: "none",
  cursor: "pointer",
} as const;

type RecipeProps = {
  initialRecipe?: RecipeData | null;
  staticPage?: boolean;
};

export const Recipe = ({ initialRecipe, staticPage = false }: RecipeProps) => {
  const { fileBasename } = useParams();
  const name = fileBasename?.replace(/\/$/, "");
  const filename = `${name}.md`;
  // Matches the title of the pre-rendered no-JS page (scripts/lib/ssr.ts).
  const title = `${name} – Recipes`;
  const [recipe, setRecipe] = useState<RecipeData | null>(
    initialRecipe ?? null,
  );
  const [loading, setLoading] = useState(!initialRecipe);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // initialRecipe is already seeded into state with loading=false; avoid a
    // synchronous setLoading inside the effect when nothing needs loading.
    if (initialRecipe && initialRecipe.filename === filename) {
      return;
    }
    let cancelled = false;
    const loadRecipe = async () => {
      try {
        setLoading(true);
        const data = await findRecipe(filename);
        if (cancelled) return;
        setRecipe(data);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError("Failed to load recipe. Please try again later.");
        console.error("Error loading recipe:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadRecipe();
    return () => {
      cancelled = true;
    };
  }, [filename, initialRecipe]);

  const html = recipe?.html || "";
  const imageNames: string[] = (recipe?.imageNames || []) as string[];
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedImage = searchParams.get("img");
  const activeImage = imageNames.find((img) => img === requestedImage);
  const handleOpen = (img: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("img", img);
    setSearchParams(next, {
      state: { openedPhoto: true },
    });
  };
  const handleClose = () => {
    if (location.state?.openedPhoto) {
      void navigate(-1);
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete("img");
    setSearchParams(next, { replace: true });
  };

  if (loading) {
    return (
      <Navigation title={title}>
        <div className="text-center py-5">
          <Spinner animation="border" role="status">
            <span className="visually-hidden">Loading recipe...</span>
          </Spinner>
          <div className="mt-2">Loading {name}...</div>
        </div>
      </Navigation>
    );
  }

  if (error || !recipe) {
    return (
      <Navigation>
        <Alert variant="danger" className="my-3">
          <Alert.Heading>Recipe not found</Alert.Heading>
          <p>{error || `Recipe "${name}" could not be found.`}</p>
        </Alert>
      </Navigation>
    );
  }

  return (
    <Navigation title={title}>
      <h1>{name}</h1>
      {imageNames.length > 0 && (
        <div style={{ marginBottom: "1rem" }}>
          <Row xs={1} sm={2} md={3} lg={4} className="g-3">
            {imageNames.map((img) => {
              const src = originalUrl(name ?? "", img);
              const photo = (
                <img
                  {...thumbnail(
                    name ?? "",
                    img,
                    recipe.photos?.[img],
                    "(min-width: 992px) 25vw, (min-width: 768px) 33vw, (min-width: 576px) 50vw, 100vw",
                  )}
                  alt={`${name} ${img}`}
                  style={{
                    width: "100%",
                    height: 200,
                    objectFit: "cover",
                    borderRadius: 6,
                  }}
                />
              );
              return (
                <Col key={img}>
                  {staticPage ? (
                    <a href={src}>{photo}</a>
                  ) : (
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      style={{ ...PHOTO_BUTTON_STYLE, borderRadius: 6 }}
                      onClick={() => handleOpen(img)}
                    >
                      {photo}
                    </button>
                  )}
                </Col>
              );
            })}
          </Row>
        </div>
      )}
      {/* The HTML is generated at build time by scripts/lib/markdown.ts, which
           passes `marked` output through sanitize-html. It originates from the
           operator-maintained recipes-md repo and is embedded in recipes.json
           and the no-JS static pages only after sanitization, so rendering it
           directly here is safe. */}
      {/* eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- sanitized at build time in scripts/lib/markdown.ts */}
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <a href={`${EDIT_BASE_URL}/${filename}`} target="_blank" rel="noreferrer">
        Edit
      </a>

      <Modal
        show={!!activeImage}
        onHide={handleClose}
        aria-label={`${name} photo`}
        centered
        size="lg"
      >
        <Modal.Body style={{ padding: 0, background: "#000" }}>
          {activeImage && (
            <button
              type="button"
              aria-label={`Close photo ${name} ${activeImage}`}
              style={PHOTO_BUTTON_STYLE}
              onClick={handleClose}
            >
              <img
                src={originalUrl(name ?? "", activeImage)}
                width={recipe.photos?.[activeImage]?.width}
                height={recipe.photos?.[activeImage]?.height}
                alt={`${name} ${activeImage}`}
                style={{ width: "100%", height: "auto", display: "block" }}
              />
            </button>
          )}
        </Modal.Body>
      </Modal>
    </Navigation>
  );
};
