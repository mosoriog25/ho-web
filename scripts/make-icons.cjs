// Genera los iconos de H&O Admin (PWA) a partir del logo oficial H&O Motors (versión blanca) sobre Carbon (#111315).
// Solo escribe en public/pwa/. NO toca el favicon de la web pública (src/app/icon.png, apple-icon.png, favicon.ico).
// Uso: node scripts/make-icons.cjs
const s = require("sharp");
const SRC = "public/images/brand/logo-ho-motors-white.png"; // 744 x 383, fondo transparente
const CARBON = { r: 17, g: 19, b: 21, alpha: 1 };

// `fill` = ancho del logo como fracción del lienzo. Los "maskable" deben quedar dentro de la zona segura (círculo del 80%).
async function icon(size, fill, out) {
  const w = Math.round(size * fill);
  const logo = await s(SRC).resize({ width: w }).png().toBuffer();
  await s({ create: { width: size, height: size, channels: 4, background: CARBON } })
    .composite([{ input: logo, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toFile(out);
}

(async () => {
  await icon(192, 0.8, "public/pwa/icon-192.png");
  await icon(512, 0.8, "public/pwa/icon-512.png");
  await icon(512, 0.6, "public/pwa/maskable-512.png");
  await icon(180, 0.78, "public/pwa/apple-touch-icon.png"); // iOS no admite transparencia
})();
