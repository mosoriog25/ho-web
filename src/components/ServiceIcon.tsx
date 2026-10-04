import { Drop, Gear, Handshake, ListChecks, PaintBrushBroad, Wrench } from "@phosphor-icons/react/dist/ssr";
import type { ServiceIconKey } from "@/config/services";

const map = { wrench: Wrench, checklist: ListChecks, gear: Gear, paint: PaintBrushBroad, handshake: Handshake, drop: Drop } as const;

/** Ícono de servicio dentro del hexágono dorado de la marca (cita de la publicación original). */
export default function ServiceIcon({ name, size = 72, iconSize = 34 }: { name: ServiceIconKey; size?: number; iconSize?: number }) {
  const Icon = map[name];
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 72 72" className="absolute inset-0 size-full" aria-hidden="true">
        <polygon points="36,3 66,19.5 66,52.5 36,69 6,52.5 6,19.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      <Icon size={iconSize} weight="light" aria-hidden="true" />
    </span>
  );
}
