# QA repetible de H&O (`scripts/qa`)

Pruebas de extremo a extremo y de seguridad para repetir desde **cualquier computador** después de clonar el proyecto. Cubren G2 (reservas),
G3 (Admin), G4 (cotizaciones y fotos privadas), G5.1 (límites por IP, cabeceras) y G5.2 (limpieza).

## Preparación (desde cero)
```bash
git clone <repo> && cd ho-web && git checkout v1-operativa
npm ci
# .env.local con las variables del proyecto (ver .env.example). Los valores NUNCA van a git ni al chat.
npm run build && npm start          # en otra terminal (modo live: NEXT_PUBLIC_HO_MODE=live en .env.local)
```
Por defecto las pruebas apuntan a `http://localhost:3000`. Para otro destino: `QA_BASE_URL=https://...`.

## Modelo de seguridad (importante)
**Nada destructivo ni que escriba corre solo.** Hay dos niveles:

| Nivel | Qué hace | Cómo se ejecuta |
|---|---|---|
| **Seguras** | Solo leen o hablan con el servidor sin guardar nada (o usan un Postgres LOCAL) | `npm run qa` (sin argumentos) |
| **Con escritura** | Escriben datos TEST en Supabase y los **eliminan al terminar** | Se piden por nombre y exigen `--allow-writes` |

Reglas que cumplen todas las suites con escritura:
- **Aislamiento:** lo que pueda BORRAR se prueba en un prefijo propio (`qa-sandbox/<id>/`) o con datos creados por la propia suite; nunca se
  ejecuta una limpieza sobre las carpetas reales `quotes/`. (Regla nacida de un incidente real el 2026-10-04, ver `docs/HANDOFF.md`.)
- **Limpieza por identidad:** al terminar eliminan solo lo que ellas crearon (por id, ruta, código, teléfono o patente de prueba).
- **Destino permitido:** las suites con escritura solo corren contra `localhost` o un *branch deploy* de Netlify (`algo--sitio.netlify.app`).
  Contra cualquier otro destino se niegan, salvo `--allow-remote-target` (úsalo solo si estás SEGURO de que no es producción).
- **Ningún secreto se imprime.** Las claves se leen de `.env.local`.

## Uso
```bash
npm run qa                                   # solo las seguras: headers, readonly, sql-local
npm run qa -- headers readonly               # suites concretas
npm run qa -- ratelimit flows storage cleanup --allow-writes
npm run qa -- admin-e2e --allow-writes --allow-auth-links
npm run qa -- cleanup --allow-writes --allow-real-cleanup-run   # además ejecuta el cron REAL sobre quotes/
```
Código de salida: 0 = todo OK · 1 = hubo fallos · 2 = suite desconocida · 3 = una suite pedida no se ejecutó por falta de autorización.

## Suites
| Suite | Escribe | Qué prueba |
|---|---|---|
| `headers` | no | Cabeceras de seguridad, CSP de bajo riesgo, sin `X-Powered-By`, caché de 15 s de la disponibilidad; en `off`/`demo`, las APIs dan 404 |
| `readonly` | no | G2: disponibilidad, validaciones, honeypot; G3: lectura del Admin con la consulta real |
| `sql-local` | no (Postgres local) | Migraciones 0001 a 0005, `create_*_request`, `rate_limit_*` y `cleanup_test_data.sql` (guardas, corte, idempotencia, reversión). Necesita `npm i --no-save @electric-sql/pglite` |
| `ratelimit` | contadores | **Solo local** (en un branch deploy/Netlify hace `SKIP / N/A`, nunca PASS). Límites aprobados, `Retry-After`, topes diarios, **concurrencia real**, IP hasheada, privacidad de la tabla |
| `flows` | TEST (se elimina) | 1 reserva y 1 cotización reales por la API, doble reserva rechazada |
| `storage` | archivos TEST (se eliminan) | URLs firmadas, archivos falsos, subida incompleta, límites, privacidad del bucket |
| `cleanup` | prefijo aislado | Limpieza de huérfanos, vínculo con cotizaciones, purga, fallos parciales, carrera, función de Netlify |
| `netlify-ip` | contadores | Solo contra un branch deploy: comprueba que la IP del límite la impone la plataforma y no se puede falsificar |
| `admin-e2e` | TEST (se elimina) | Acciones del Admin con una sesión de staff real bajo RLS: estados, hora, bloqueos, historial, búsqueda, cotizaciones |

## Notas
- `admin-e2e` genera **un** enlace de acceso (`generateLink`) para el primer usuario de `public.staff`, sin enviar correo. En Supabase cada usuario
  tiene un solo token de enlace vigente: no la corras mientras alguien espera un enlace por correo.
- **`ratelimit` es exclusivamente local:** Netlify sobrescribe `x-nf-client-connection-ip` con la IP real del visitante, así que las "IPs distintas" de la suite compartirían contador (fallos falsos) y gastarían los topes diarios reales de quien la ejecute. Contra un branch deploy se omite con `SKIP / N/A en Netlify`; el límite en Netlify lo prueba `netlify-ip`. Tras `netlify-ip`, la IP de quien lo ejecutó queda limitada en cotizaciones ~10 min: esperar antes de `flows`.
- `ratelimit` usa IPs de documentación (`203.0.113.x`) en la cabecera `x-nf-client-connection-ip`; esa cabecera solo se respeta
  si la fija la plataforma (Netlify). Verificarlo en el branch deploy es parte de G5.3.
- Las suites no sustituyen una revisión visual en un iPhone real ni la revisión final del launch gate (`docs/DESIGN_STANDARD.md`).
