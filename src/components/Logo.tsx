import Image from "next/image";
import { business } from "@/config/business";

// Logotipo oficial H&O Servicio Automotriz (PNG con fondo transparente).
export default function Logo({ className = "h-10 w-auto" }: { className?: string }) {
  return (
    <Image
      src="/images/branding/logo-wordmark.png"
      alt={business.name}
      width={775}
      height={310}
      priority
      sizes="160px"
      className={className}
    />
  );
}
