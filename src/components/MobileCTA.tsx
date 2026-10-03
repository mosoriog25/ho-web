import { Phone, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import { telHref, whatsappUrl } from "@/config/business";

export default function MobileCTA() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/30 bg-navy-950/95 backdrop-blur-md md:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="grid grid-cols-2 gap-3 p-3">
        <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="press flex min-h-14 items-center justify-center gap-2 rounded-md bg-gold text-base font-bold uppercase tracking-wide text-navy-950">
          <WhatsappLogo size={26} weight="fill" aria-hidden="true" /> WhatsApp
        </a>
        <a href={telHref} className="press flex min-h-14 items-center justify-center gap-2 rounded-md border-2 border-gold text-base font-bold uppercase tracking-wide text-ivory">
          <Phone size={24} weight="bold" className="text-gold-light" aria-hidden="true" /> Llamar
        </a>
      </div>
    </div>
  );
}
