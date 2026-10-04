/** Número para wa.me: solo dígitos, con prefijo de Chile si viene como celular local. */
export function toWhatsAppNumber(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("56")) return d;
  if (d.length === 9 && d.startsWith("9")) return `56${d}`;
  if (d.length === 8) return `569${d}`;
  return d;
}

export const toTelHref = (phone: string) => {
  const w = toWhatsAppNumber(phone);
  return `tel:+${w}`;
};

export const customerWhatsAppUrl = (phone: string, text?: string) =>
  `https://wa.me/${toWhatsAppNumber(phone)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/** Clave estable de cliente (por ahora, su teléfono normalizado). */
export const customerKey = (phone: string) => toWhatsAppNumber(phone);
