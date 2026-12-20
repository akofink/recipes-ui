import { FC, useState, useEffect } from "react";
import { Link } from "react-router";
import { Card, Col } from "react-bootstrap";
import { thumbnail } from "../photos";
import { GithubFile, RecipeData } from "../types";
import { findRecipeByName } from "../services/recipes";

type RecipeCardProps = GithubFile & {
  recipe?: RecipeData | null;
};

export const RecipeCard: FC<RecipeCardProps> = ({ name, recipe }) => {
  const [loadedRecipe, setLoadedRecipe] = useState<RecipeData | null>(null);

  // When the parent passes `recipe`, use it directly instead of mirroring it
  // into state (a synchronous setState inside the effect, which the linter
  // flags and which only causes an extra render). Only fetch by name when the
  // parent does not provide the data.
  useEffect(() => {
    if (recipe) return;
    let cancelled = false;
    const loadRecipe = async () => {
      if (!name) return;
      try {
        const data = await findRecipeByName(name);
        if (!cancelled) setLoadedRecipe(data);
      } catch (err) {
        if (!cancelled) console.error("Error loading recipe for card:", err);
      }
    };

    loadRecipe();
    return () => {
      cancelled = true;
    };
  }, [name, recipe]);

  const data = recipe ?? loadedRecipe;
  const imageName = data?.imageName ?? null;
  // Columns per row follow the list grid: 2, 3, 4, then 5.
  const image = imageName
    ? thumbnail(
        name ?? "",
        imageName,
        data?.photos?.[imageName],
        "(min-width: 992px) 20vw, (min-width: 768px) 25vw, (min-width: 576px) 33vw, 50vw",
      )
    : { src: "/empty.svg" };

  return (
    <Col>
      <Card className="recipe-card">
        <Link to={`/${name}`} className="clean-link overflow-hidden">
          <Card.Img
            className={"recipe-card-img"}
            variant="top"
            alt=""
            loading="lazy"
            {...image}
          />
          <Card.Body>
            <Card.Title className="recipe-card-title" as="h2" title={name}>
              {name}
            </Card.Title>
          </Card.Body>
        </Link>
      </Card>
    </Col>
  );
};

export default RecipeCard;
