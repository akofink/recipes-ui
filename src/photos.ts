import { RECIPESMD_RAW } from "./constants";
import { Photo } from "./types";

export const originalUrl = (recipe: string, image: string): string =>
  `${RECIPESMD_RAW}/images/${recipe}/${image}`;

const variantUrl = (photo: Photo, width: number) =>
  `/static/images/${photo.key}-${width}.webp`;

/**
 * Attributes for showing a photo smaller than full size. Data generated without
 * variants falls back to the original.
 */
export const thumbnail = (
  recipe: string,
  image: string,
  photo: Photo | undefined,
  sizes: string,
) =>
  photo
    ? {
        sizes,
        srcSet: photo.widths
          .map((width) => `${variantUrl(photo, width)} ${width}w`)
          .join(", "),
        width: photo.width,
        height: photo.height,
        src: variantUrl(
          photo,
          photo.widths[Math.min(1, photo.widths.length - 1)],
        ),
      }
    : { src: originalUrl(recipe, image) };
