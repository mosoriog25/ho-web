import { InstagramLogo } from "@phosphor-icons/react/dist/ssr";
import BrandLogo from "./home/BrandLogo";
import { container } from "./home/ui";
import { business, contacts, navLinks, telHref } from "@/config/business";

const link = "inline-flex min-h-11 items-center text-[14px] text-steel transition-colors duration-200 ease-ho hover:text-white";

export default function Footer() {
  return (
    <footer className="ho-dark border-t border-white/10 bg-carbon pb-28 pt-12 text-white md:pb-10">
      <div className={`${container} flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between`}>
        <BrandLogo variant="white" className="h-14 w-auto self-start" />
        <nav aria-label="Pie de página">
          <ul className="flex flex-wrap gap-x-7 gap-y-0">
            {[...navLinks, { href: "#contacto", label: "Contacto" }].map((l) => (
              <li key={l.href}><a href={l.href} className={link}>{l.label}</a></li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-col">
          <a href={business.instagramUrl} target="_blank" rel="noopener noreferrer" className={`${link} gap-2`}><InstagramLogo size={18} weight="regular" aria-hidden="true" /> {business.instagram}</a>
          {contacts.map((c) => (
            <a key={c.id} href={telHref(c)} className={link}>{c.name.split(" ")[0]}: {c.phoneDisplay}</a>
          ))}
        </div>
      </div>
      <p className={`${container} mt-8 text-[12px] text-steel`}>© {new Date().getFullYear()} {business.name}, {business.descriptor}.</p>
    </footer>
  );
}
