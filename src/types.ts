export type GithubFile = {
  filename?: string;
  name?: string;
  imageDir?: string;
};

export type Photo = {
  key: string;
  width: number;
  height: number;
  widths: number[];
};

export type RecipeData = {
  name: string;
  filename: string;
  imageName: string | null;
  imageNames?: string[];
  photos?: Record<string, Photo>;
  markdown: string;
  html?: string;
};
