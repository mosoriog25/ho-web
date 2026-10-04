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

/** Teléfono guardado como dígitos (56912345678) -> "+56 9 1234 5678" para mostrarlo en el Admin. */
export function formatPhoneDisplay(digits: string): string {
  const d = digits.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("56")) return `+56 ${d[2]} ${d.slice(3, 7)} ${d.slice(7)}`;
  return d ? `+${d}` : digits;
}
