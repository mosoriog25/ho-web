import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Calidades permitidas para next/image (la foto del Hero usa 55; el resto, 75 por defecto).
    qualities: [55, 75],
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
