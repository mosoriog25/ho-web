# Branch deploy seguro de `v1-operativa` (G5.3)

Objetivo: probar el modo **live** en Internet real, en una URL aparte, **sin tocar producción**. Este documento es el plan; **ningún paso irreversible
se ejecuta sin la autorización del Founder** (el push en particular).

## Qué NO se hace
- No se hace merge a `main` ni deploy de producción. `main` sigue en `4fe9f73`.
- No se toca `netlify.toml`.
- `NEXT_PUBLIC_HO_MODE=live` **nunca** va en el contexto de Producción ni en Deploy Previews: solo en el branch `v1-operativa`.

## 1. Qué se subiría con el push (solo la rama `v1-operativa`)
Comando previsto (solo cuando el Founder lo autorice): `git push origin v1-operativa` (sin `--force`, sin tocar `main`).
`git log origin/v1-operativa..HEAD` (2026-10-04): 9 commits (`78ddaf4` G2, `01b59ea` G3, `6bef79e` skills, `bff2be2` acceso al Admin, `59d7ad9` G4,
`a580b45` docs, `3fa318d` estándar de diseño, `958f50d` G5.1, `3df098c` G5.2) y, si se aprueba, el commit de G5.3.
Revisados 8.526 líneas de diff: **sin valores de `.env.local`, sin claves** (`sb_secret_`, `sb_publishable_`, JWT), sin archivos `.env*` (solo `.env.example`
con los nombres vacíos), sin `AGENTS.md` ni `CLAUDE.md`. `.env.local` nunca estuvo en el historial. Repetir este escaneo justo antes del push.

## 2. Preparación en Supabase (la hace el Founder)
- **Authentication > URL Configuration > Redirect URLs:** agregar `https://v1-operativa--incomparable-yeot-4a4df6.netlify.app/**`. Los comodines actuales
  (`https://incomparable-yeot-4a4df6.netlify.app/**`) **no** cubren esa dirección, porque el branch deploy usa otro subdominio. Sin esto el enlace de
  acceso al Admin no funciona en el branch deploy. La Site URL no cambia.
- Recordatorio: el correo integrado de Supabase permite **2 correos por hora** y solo a miembros de la organización (SMTP propio sigue siendo
  bloqueo de lanzamiento, no de este paso).

## 3. Preparación en Netlify (la hace el Founder)
**Site configuration > Build & deploy > Branches and deploy contexts:** activar *Branch deploys* y agregar solo la rama `v1-operativa`
(hoy la URL del branch da 404 porque no están activados).

**Site configuration > Environment variables** (Add a variable > con valores distintos por contexto). Todas con alcance **Branch deploys > solo `v1-operativa`**:

| Variable | Tipo | Valor / de dónde sale | Alcance (scopes) |
|---|---|---|---|
| `NEXT_PUBLIC_HO_MODE` | pública | `live` | Builds. **Solo** el branch `v1-operativa` |
| `NEXT_PUBLIC_SUPABASE_URL` | pública | Project URL (Supabase > Project Settings > Data API) | Builds |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | pública | clave publishable (Project Settings > API Keys) | Builds |
| `SUPABASE_SERVICE_ROLE_KEY` | **SECRETA** | clave `secret` (Project Settings > API Keys). Marcar *Contains secret values* | Functions / runtime |
| `RATE_LIMIT_SALT` | **SECRETA** | una nueva: `openssl rand -hex 32` (distinta de la local) | Functions / runtime |
| `CRON_SECRET` | **SECRETA** | una nueva: `openssl rand -hex 32` (distinta de la local) | Functions / runtime |

Notas: (a) las `NEXT_PUBLIC_*` se incrustan al compilar, por eso necesitan el alcance *Builds*; las secretas solo se leen en tiempo de ejecución.
(b) Copiar los valores directamente desde Supabase y desde la terminal a Netlify; **no pasarlos por el chat**. (c) Ninguna variable de este paso
se crea en el contexto de Producción. (d) La función programada de limpieza **no corre en branch deploys** (solo en producción); la ruta se prueba a mano.

## 4. Riesgos conocidos y cómo se revierte
- La carpeta `netlify/functions/` es nueva: si Netlify no pudiera empaquetar `cleanup.mts`, el deploy del branch fallaría (sin afectar producción).
  Reversión: borrar ese archivo en la rama y volver a subir, o desactivar los branch deploys.
- Cualquier problema se revierte sin tocar producción: desactivar *Branch deploys* o borrar las variables del contexto del branch.
- Un branch deploy usa el **mismo proyecto Supabase** que las pruebas locales (hoy solo contiene datos TEST).

## 5. Pruebas después del push (con la URL del branch como `QA_BASE_URL`)
```bash
QA_BASE_URL=https://v1-operativa--incomparable-yeot-4a4df6.netlify.app npm run qa -- headers readonly
QA_BASE_URL=... npm run qa -- netlify-ip ratelimit flows storage cleanup --allow-writes
QA_BASE_URL=... npm run qa -- admin-e2e --allow-writes --allow-auth-links      # solo con autorización (genera un enlace de acceso)
```
Además, a mano: reservar y cotizar con fotos desde un teléfono real; iniciar sesión en el Admin desde el teléfono (instalarlo como app); el interruptor
**Powered by Netlify badge** (Project configuration > General); y probar la ruta de limpieza una vez:
`curl -X POST <URL del branch>/api/cron/cleanup -H "Authorization: Bearer <CRON_SECRET>"` (borra solo huérfanos de más de 24 h).

Qué se confirma con esto: que `x-nf-client-connection-ip` la impone la plataforma y no se puede falsificar (suite `netlify-ip`), que `RATE_LIMIT_SALT` está
configurada (si faltara, el servidor registra "falta RATE_LIMIT_SALT" y no limita), que la caché de 15 s de la CDN funciona, y el flujo completo en Internet.
