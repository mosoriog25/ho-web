import type { MetadataRoute } from "next";
import { business } from "@/config/business";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: business.domain, lastModified: new Date(), changeFrequency: "monthly", priority: 1 }];
}
