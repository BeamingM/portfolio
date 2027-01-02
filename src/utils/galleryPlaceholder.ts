import placeholders from "@/config/gallery-placeholders.json";

export function galleryPlaceholder(src: string): `data:image/${string}` | "empty" {
  const url = placeholders[src as keyof typeof placeholders];
  return url?.startsWith("data:image/") ? url as `data:image/${string}` : "empty";
}
