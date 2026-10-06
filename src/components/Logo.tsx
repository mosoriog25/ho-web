import Image from "next/image";
import { business } from "@/config/business";

// Logotipo oficial H&O Servicio Automotriz (PNG con fondo transparente).
// onLight: sobre fondo claro se agrega un halo oscuro muy fino al renderizar para que "SERVICIO AUTOMOTRIZ" (plata) se lea. El archivo del logo no se modifica.
export default function Logo({ className = "h-10 w-auto", priority = true, onLight = false }: { className?: string; priority?: boolean; onLight?: boolean }) {
  return (
    <Image
      src="/images/branding/logo-wordmark.png"
      alt={business.name}
      width={775}
      height={310}
      priority={priority}
      sizes="160px"
      className={onLight ? `${className} [filter:drop-shadow(0_0_.6px_rgb(11_17_24/.9))_drop-shadow(0_0_.5px_rgb(11_17_24/.6))]` : className}
    />
  );
}
