import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/booth", "/p/"],
    },
    sitemap: "https://chakarin.pics/sitemap.xml",
  };
}
