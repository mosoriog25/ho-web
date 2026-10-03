// Datos del negocio: edita aquí y se actualiza toda la web.
// Los campos vacíos ("") no se muestran en la página.
export const business = {
  name: "H&O Servicio Automotriz",
  shortName: "H&O",
  domain: "https://homotors.cl",
  phoneDisplay: "+56 9 4502 3085",
  phone: "+56945023085",
  whatsapp: "56945023085",
  email: "revisionhomotors@gmail.com",
  instagram: "@homotors.cl",
  instagramUrl: "https://www.instagram.com/homotors.cl/",
  serviceArea: "Atendemos en todo Santiago",
  address: "",
  mapsUrl: "",
  schedule: "",
};

export const telHref = `tel:${business.phone}`;
export const whatsappUrl = (text?: string) =>
  `https://wa.me/${business.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const navLinks = [
  { href: "#inicio", label: "Inicio" },
  { href: "#servicios", label: "Servicios" },
  { href: "#nosotros", label: "Nosotros" },
  { href: "#galeria", label: "Galería" },
  { href: "#contacto", label: "Contacto" },
];
