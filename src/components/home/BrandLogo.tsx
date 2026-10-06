import Image from "next/image";
import { business } from "@/config/business";

/**
 * Logo oficial H&O Motors (preparado a partir del logo entregado: mismo diseño y proporciones, fondo transparente).
 *  - carbon: para fondos claros.   - white: para fondos oscuros.
 */
export default function BrandLogo({ variant = "carbon", className = "h-11 w-auto", priority = false }: { variant?: "carbon" | "white"; className?: string; priority?: boolean }) {
  return (
    <Image
      src={`/images/brand/logo-ho-motors-${variant}.png`}
      alt={`${business.name}, ${business.descriptor}`}
      width={744}
      height={383}
      priority={priority}
      sizes="140px"
      className={className}
    />
  );
}
