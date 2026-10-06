// Datos del negocio: edita aquí y se actualiza toda la web.
// Los campos vacíos ("") no se muestran en la página.
export const business = {
  name: "H&O Motors",
  descriptor: "Servicio Automotriz",
  shortName: "H&O",
  domain: "https://homotors.cl",
  email: "revisionhomotors@gmail.com",
  instagram: "@homotors.cl",
  instagramUrl: "https://www.instagram.com/homotors.cl/",
  serviceArea: "Atendemos en todo Santiago",
  address: "",
  mapsUrl: "",
  schedule: "",
};

/** Primer mensaje de WhatsApp: la persona completa su nombre. La automatización con menú de servicios requiere WhatsApp Business Platform (futuro). */
export const WHATSAPP_INTRO = "Hola, mi nombre es ";

export type Contact = {
  id: string;
  name: string;
  phoneDisplay: string;
  phone: string; // formato tel:
  whatsapp: string; // formato wa.me (sin +)
};

// Contactos oficiales de H&O. Aquí se editan los teléfonos de toda la web.
export const contacts: Contact[] = [
  {
    id: "diego",
    name: "Diego Hofer",
    phoneDisplay: "+56 9 4598 2085",
    phone: "+56945982085",
    whatsapp: "56945982085",
  },
  {
    id: "cristobal",
    name: "Cristóbal Hofer",
    phoneDisplay: "+56 9 3252 9949",
    phone: "+56932529949",
    whatsapp: "56932529949",
  },
];

export const telHref = (c: Contact) => `tel:${c.phone}`;
export const whatsappUrl = (c: Contact, text?: string) =>
  `https://wa.me/${c.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const navLinks = [
  { href: "#inicio", label: "Inicio" },
  { href: "#servicios", label: "Servicios" },
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#trabajos", label: "Trabajos" },
  { href: "#nosotros", label: "Nosotros" },
];
