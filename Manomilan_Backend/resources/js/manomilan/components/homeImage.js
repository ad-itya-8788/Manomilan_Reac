import images from "../../../data/home-images.json";

export function homeImage(source, fallback) {
  return images[source] || (fallback ? images[fallback] || fallback : source);
}
