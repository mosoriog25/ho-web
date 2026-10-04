// Reseñas REALES de clientes. Mientras esta lista esté vacía, la sección NO se muestra.
// Para agregar una: pedir permiso al cliente y copiar su texto tal cual.
//   { quote: "Texto exacto de la reseña", author: "Nombre y apellido (o inicial)", source: "Google" }
// Cuando existan reseñas en Google, enlazar aquí el perfil: googleReviewsUrl.
export type Review = { quote: string; author: string; source?: string };
export const reviews: Review[] = [];
export const googleReviewsUrl = "";
