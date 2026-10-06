import { Drop, Gear, Handshake, ListChecks, PaintBrushBroad, Wrench } from "@phosphor-icons/react/dist/ssr";
import type { ServiceIconKey } from "@/config/services";

const map = { wrench: Wrench, checklist: ListChecks, gear: Gear, paint: PaintBrushBroad, handshake: Handshake, drop: Drop } as const;

/** Ícono de servicio en un cuadrado redondeado (sistema H&O Motors). El color lo da el contenedor. */
export default function ServiceIcon({ name, size = 72, iconSize = 34 }: { name: ServiceIconKey; size?: number; iconSize?: number }) {
  const Icon = map[name];
  return (
    <span className="grid shrink-0 place-items-center rounded-[12px] border border-mist bg-warm transition-colors duration-200 ease-ho" style={{ width: size, height: size }}>
      <Icon size={iconSize} weight="regular" aria-hidden="true" />
    </span>
  );
}
