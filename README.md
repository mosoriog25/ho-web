# H&O Servicio Automotriz (homotors.cl)

Next.js + TypeScript + Tailwind CSS. Sin backend.

## Local
```bash
npm install
npm run dev      # http://localhost:3000
```

## Producción
```bash
npm run build
npm start
```

## Deploy en Vercel
1. Sube esta carpeta a un repositorio de GitHub.
2. En vercel.com: Add New > Project, importa el repo y presiona Deploy (sin configuración extra).
3. Dominio: Project > Settings > Domains, agrega `homotors.cl` (y `www.homotors.cl`) y crea en tu proveedor del dominio los registros DNS que Vercel indique.

## Editar contenido
- Datos de contacto, cobertura, dirección, mapa y horario: `src/config/business.ts`. Los campos vacíos no se muestran.
- Logo: `public/images/branding/logo-wordmark.png` (header y footer) y `src/app/icon.png` (favicon).
- Foto principal: `public/images/hero/taller.webp`. Conviene reemplazarla por una foto original en alta resolución.
- Galería: `public/images/gallery/` y la lista en `src/components/Gallery.tsx`.
- `scripts/process-images.cjs` es el script con el que se recortaron las fotos desde las capturas de Instagram (no se necesita para publicar).
