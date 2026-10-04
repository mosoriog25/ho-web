// Preparación de fotos en el navegador: validar, corregir orientación y comprimir.
// Solo usa APIs básicas (input file, <img>, canvas) que funcionan en Safari iPhone,
// Chrome Android y los navegadores internos de Instagram/WhatsApp.
//
// Hoy (demo) el resultado es una data URL local. En producción, el mismo paso entrega un Blob
// que se sube con una URL firmada al bucket privado de Supabase (ver docs/ARCHITECTURE.md).

export const PHOTO_MAX_EDGE = 1280; // px del lado mayor: suficiente para ver un daño
export const PHOTO_QUALITY = 0.72;
export const PHOTO_MAX_INPUT_BYTES = 25 * 1024 * 1024;

export type PhotoErrorCode = "not_image" | "too_big" | "unreadable";
export class PhotoError extends Error {
  code: PhotoErrorCode;
  constructor(code: PhotoErrorCode) {
    super(code);
    this.code = code;
  }
}

export const photoErrorText: Record<PhotoErrorCode, string> = {
  not_image: "Ese archivo no es una foto. Elige una imagen, por favor.",
  too_big: "Esa foto es muy pesada. Prueba con otra.",
  unreadable: "No pudimos abrir esa foto. Prueba con otra o sácala de nuevo.",
};

const looksLikeImage = (f: File) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(f.name);

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new PhotoError("unreadable"));
    img.src = url;
  });
}

export type PreparedPhoto = { dataUrl: string; bytes: number };

export async function prepareQuotePhoto(file: File): Promise<PreparedPhoto> {
  if (!looksLikeImage(file)) throw new PhotoError("not_image");
  if (file.size > PHOTO_MAX_INPUT_BYTES) throw new PhotoError("too_big");

  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) throw new PhotoError("unreadable");
    const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new PhotoError("unreadable");
    ctx.fillStyle = "#ffffff"; // PNG con transparencia -> fondo blanco al pasar a JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", PHOTO_QUALITY);
    if (!dataUrl.startsWith("data:image/jpeg")) throw new PhotoError("unreadable");
    return { dataUrl, bytes: Math.round((dataUrl.length - 23) * 0.75) };
  } finally {
    URL.revokeObjectURL(url);
  }
}
