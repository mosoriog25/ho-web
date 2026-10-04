import Link from "next/link";
import ContactChooser from "./ContactChooser";
import { ctaHref, type CtaKind } from "@/lib/ctas";
import type { ServiceId } from "@/config/services";

/**
 * Un solo componente para todos los botones de Agendar y Cotizar de la landing.
 *  - Sistema encendido: lleva a /agendar o /cotizar (con el servicio ya elegido si se indica).
 *  - Sistema apagado (producción hoy): Agendar baja al formulario de contacto y Cotizar abre WhatsApp.
 */
export default function ActionLink({ kind, service, className, children }: { kind: CtaKind; service?: ServiceId; className: string; children: React.ReactNode }) {
  const href = ctaHref(kind, service);
  if (href) return <Link href={href} className={className}>{children}</Link>;
  if (kind === "agendar") return <a href="#contacto" className={className}>{children}</a>;
  return (
    <ContactChooser kind="whatsapp" className={className}>
      {children}
    </ContactChooser>
  );
}
