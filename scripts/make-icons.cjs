// Genera los iconos de H&O Admin (PWA) y los favicons a partir del sello oficial (badge.png, 512 px).
// No se rediseña nada: es el mismo sello, solo recortado/escalado sobre azul marino cuando el sistema lo exige.
const s = require("sharp");
const SRC = "public/images/branding/badge.png";
const NAVY = { r: 2, g: 11, b: 18, alpha: 1 };

async function onNavy(size, badge, out) {
  const b = await s(SRC).resize(badge, badge).png().toBuffer();
  await s({ create: { width: size, height: size, channels: 4, background: NAVY } })
    .composite([{ input: b, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toFile(out);
}

(async () => {
  await s(SRC).resize(192, 192).png({ compressionLevel: 9 }).toFile("public/pwa/icon-192.png");
  await s(SRC).resize(512, 512).png({ compressionLevel: 9 }).toFile("public/pwa/icon-512.png");
  await onNavy(512, 400, "public/pwa/maskable-512.png"); // el sello ocupa ~78%: zona segura de iconos "maskable"
  await onNavy(180, 150, "public/pwa/apple-touch-icon.png"); // iOS no admite transparencia
  await s(SRC).resize(64, 64).png({ compressionLevel: 9, palette: true }).toFile("src/app/icon.png"); // favicon liviano: no compite con la foto del Hero
  await onNavy(180, 150, "src/app/apple-icon.png");
})();
