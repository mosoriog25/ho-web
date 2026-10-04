import { InstagramLogo } from "@phosphor-icons/react/dist/ssr";
import Logo from "./Logo";
import { business, contacts, navLinks, telHref } from "@/config/business";

export default function Footer() {
  return (
    <footer className="border-t border-gold/25 bg-navy-950 pb-32 pt-12 md:pb-12">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <Logo className="h-12 w-auto self-start" priority={false} />
        <nav aria-label="Pie de página">
          <ul className="flex flex-wrap gap-x-8 gap-y-1">
            {navLinks.map((l) => (
              <li key={l.href}><a href={l.href} className="nav-link inline-flex min-h-12 min-w-11 items-center px-1 text-base text-ivory/90 hover:text-gold-light">{l.label}</a></li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-col gap-1 text-base">
          <a href={business.instagramUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-2 hover:text-gold-light"><InstagramLogo size={24} weight="light" className="text-gold" aria-hidden="true" /> {business.instagram}</a>
          {contacts.map((c) => (
            <a key={c.id} href={telHref(c)} className="inline-flex min-h-12 items-center hover:text-gold-light">{c.name.split(" ")[0]}: {c.phoneDisplay}</a>
          ))}
        </div>
      </div>
      <p className="mx-auto mt-8 max-w-7xl px-5 text-sm text-silver sm:px-8">© {new Date().getFullYear()} {business.name}.</p>
    </footer>
  );
}
