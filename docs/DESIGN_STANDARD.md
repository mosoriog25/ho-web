# H&O: estándar de calidad y diseño (anti "vibe-coded" / anti AI-slop)

Regla PERMANENTE del Founder (registrada 2026-10-04). Se aplica a todo desarrollo futuro y será una **restricción obligatoria** cuando llegue el Visual/Immersive Pass. Es parte de la lectura obligatoria al empezar un chat (ver `docs/HANDOFF.md`).

## Alcance y jerarquía
- **No reemplaza decisiones ya aprobadas** del proyecto (arquitectura, seguridad, modos `off`/`demo`/`live`, backend, flujos). Las completa.
- **La paleta actual de H&O (azul y dorado), el logo y la identidad de marca se mantienen** hasta que el dueño de H&O apruebe un cambio. Este documento no cambia ningún color. Una paleta blanca, negra o grafito es solo una idea por validar con el dueño.
- No se rediseña nada por el solo hecho de registrar este estándar. El Visual/Immersive Pass sigue sin empezar (ver HANDOFF).
- Objetivo: que H&O se sienta intencional, profesional, automotriz y propio, no una web genérica hecha rápido con IA.

## 1. Reglas visuales
**Evitar:**
- gradientes morados o gradientes genéricos de IA;
- abuso de botones tipo píldora (pill);
- layouts genéricos de SaaS o startup;
- iconografía con emojis;
- componentes añadidos solo para "llenar" espacio;
- efectos visuales sin función;
- animaciones o trucos ligados al cursor (cursor animations/gimmicks): desactivados por defecto; cualquier excepción se propone y requiere aprobación del Founder antes de implementarse;
- patrones reconocibles de plantillas generadas por IA.

## 2. Contenido real: nunca inventar
No inventar ni publicar como hecho, salvo que H&O lo haya entregado o confirmado:
- reseñas, testimonios y estrellas;
- cantidad de clientes y de vehículos atendidos;
- años de experiencia;
- porcentajes, métricas y estadísticas;
- premios, certificaciones y partners;
- claims comerciales y cualquier otra prueba social.

Reglas derivadas:
- **No hay contadores falsos** de clientes.
- Si falta un dato, **no se publica**; se pregunta al Founder (patrón ya usado: `src/config/reviews.ts` vacío oculta la sección).
- **Copy:** específico, útil, automotriz, directo, creíble y propio de los servicios reales de H&O. Nada vago que podría ser de cualquier empresa. Ejemplos de lo que NO se escribe: "Transformamos tu experiencia automotriz", "Elevamos el cuidado de tu vehículo", "Donde la innovación se encuentra con la excelencia".
- Cada titular debe decir algo real sobre H&O.

## 3. Imágenes
- **Prioridad absoluta: fotografías reales de H&O.**
- No usar fotografías generadas por IA ni genéricas para simular el taller, trabajadores, clientes, vehículos atendidos, instalaciones o trabajos realizados.
- Si falta un asset real: usar un placeholder **claramente identificado** solo durante el desarrollo, pedir el asset, o diseñar alrededor de su ausencia.
- **No inventar evidencia visual.**

## 4. 3D y motion: sí, con justificación
H&O **sí** tendrá una experiencia 3D/immersive. Este estándar NO significa "web estática".

Se busca: profundidad, composición espacial, CSS 3D, parallax, scroll choreography, transiciones, microinteracciones, fotografía con profundidad y, eventualmente, WebGL/Three.js solo si aporta valor claro y mantiene buen rendimiento móvil.

**Cada animación debe justificar su existencia** (pasar el filtro de la skill `find-animation-opportunities`: frecuencia, propósito, velocidad, función).

Evitar:
- animaciones exageradas solo para impresionar;
- scroll hijacking innecesario;
- elementos moviéndose constantemente;
- efectos que siguen al cursor (gimmick): desactivados por defecto;
- retrasos que hagan más lenta la navegación;
- animaciones que dificulten leer;
- efectos que sacrifiquen el rendimiento;
- copiar una landing de Awwwards sin considerar el negocio.

Debe sentirse premium y fluida, no "vibe-coded". Se usan activamente las skills de Emil Kowalski (`.claude/skills/`). Siempre se respeta `prefers-reduced-motion`.

## 5. Copy y tipografía
Evitar el abuso de: rayas largas (em dashes), buzzwords, frases vagas, mayúsculas decorativas innecesarias y microcopy generado por IA que no aporta información.

## 6. Launch gate (condiciones para el lanzamiento público)
H&O NO se considera lista para lanzamiento público hasta cumplir todo esto. La columna "Hoy" es el estado verificado el 2026-10-04 (no es una aprobación).

| # | Condición | Hoy (2026-10-04) |
|---|---|---|
| 1 | Dominio personalizado conectado | **Pendiente.** `homotors.cl` no resuelve en DNS; hoy solo existe la URL `*.netlify.app` |
| 2 | Favicon correcto | Existen `src/app/icon.png` (64 px) y `apple-icon.png`; falta revisarlos en el sitio final |
| 3 | Metadata, title y description correctos | Existen ("H&O Servicio Automotriz \| Mantención y Reparación"); revisar con el dueño |
| 4 | Open Graph correcto | Usa `taller.webp` de 923×691 (no es la proporción estándar de 1200×630); revisar y probar al compartir |
| 5 | Ningún "Made with AI" | Sin marcas de generadores en `src` ni `public` (búsqueda del 2026-10-04); revisar en el sitio publicado |
| 6 | Ningún badge o watermark no deseado | **Pendiente.** Hay un badge inyectado por Netlify (ver el punto siguiente) |
| 7 | Revisar específicamente "Powered by Netlify" | **Pendiente.** Lo inyecta Netlify (`/.netlify/scripts/hud`), no viene del código; se apaga en Project configuration > General > Powered by Netlify badge, sin redesplegar |
| 8 | Privacy Policy | **No existe.** Hay formularios que piden nombre y teléfono |
| 9 | Terms & Conditions | **No existe** |
| 10 | Navegación móvil | Existe; revisión final en iPhone pendiente |
| 11 | Accesibilidad básica | Trabajada en la Fase F (foco, contraste, zonas de toque); falta revisión final |
| 12 | Performance móvil | Trabajada en la Fase F; falta medir en el sitio final y con el Visual Pass |
| 13 | SEO técnico | Metadata, robots y sitemap existen; el sitemap solo lista la raíz |
| 14 | `robots` y `sitemap` correctos | `robots.txt` permite todo salvo `/admin`; `/agendar` y `/cotizar` están `noindex` hasta decidirlo |
| 15 | Formularios reales funcionando | `/agendar` y `/cotizar` probados con Supabase en localhost (G2 a G4); el formulario de contacto abre WhatsApp |
| 16 | Auth/Admin funcionando | Probado en localhost (G1 a G3 y la mejora de acceso); falta probar en iPhone/PWA |
| 17 | Ninguna credencial o secreto expuesto | Auditoría de bundle OK en cada fase; repetir antes de lanzar |
| 18 | Fotografías finales reales | Hay fotos reales (hero, 2 pares antes/después, 5 revisiones técnicas); confirmar que son las finales |
| 19 | Ningún contenido TEST visible | **Pendiente.** Hay datos TEST en Supabase, reglas de agenda TEST y avisos "horarios de prueba" que se muestran mientras no estén confirmadas |
| 20 | Ningún dato inventado | **Pendiente de revisión:** ver los hallazgos de la sección 7 |
| 21 | Ningún placeholder visible | Dirección, horario público y correo de contacto siguen sin confirmar y ocultos; revisar al final |
| 22 | Revisión final en iPhone | Pendiente |
| 23 | Revisión final en escritorio | Pendiente |
| 24 | Aprobación del Founder | Pendiente |
| 25 | Aprobación del dueño de H&O (cuando corresponda) | Pendiente; incluye cualquier cambio de paleta o identidad |

## 7. Revisión del sitio actual contra este estándar (2026-10-04, solo lectura)
**Cumple:**
- Sin reseñas, estrellas, cifras ni contadores: `src/config/reviews.ts` está vacío y la sección no se muestra.
- Sin emojis ni rayas largas en el texto público.
- Sin botones tipo píldora en la landing; sin gradientes morados (los gradientes que hay son velos azul marino sobre la foto del hero para dar legibilidad y los cortes diagonales de sección).
- Sin cursor animations.
- Las fotos antes/después y de revisiones técnicas son las entregadas por el Founder; no hay imágenes de IA en el código.

**Hallazgos (conflictos a resolver; no se corrigen ahora):**
1. **Claims genéricos de calidad y experiencia sin dato detrás**: `Hero.tsx:10` ("Experiencia y compromiso"), `Hero.tsx:56` ("Trabajo confiable, transparente y de calidad"), `About.tsx:6` y `About.tsx:9` ("Confianza", "Experiencia: Profesionales comprometidos"), `About.tsx:19` ("un servicio claro, honesto y de calidad") y `services.ts:32` ("mayor vida útil"). No son cifras, pero son frases vagas que podrían ser de cualquier taller. Deben confirmarse con H&O o reescribirse con hechos concretos (qué hacen, cómo trabajan).
2. **`serviceArea` "Atendemos en todo Santiago"** (`business.ts:10`) se publica como hecho y en el JSON-LD: confirmar con H&O.
3. **Mayúsculas decorativas**: la landing usa `uppercase` en titulares y botones (Hero, Servicios, Galería, Nosotros, Contacto, barra móvil). Revisar en el Visual Pass qué casos aportan algo.
4. **Texto "Horarios de prueba" y "Agenda de prueba"** (`live-api.ts`, `AdminShell.tsx`): correctos mientras las reglas sean TEST, pero son contenido TEST visible: no pueden llegar al lanzamiento (ver el launch gate, punto 19).
5. **Efectos ligados al cursor: DESACTIVADOS por defecto (decisión del Founder, 2026-10-04).** No hay cursor animations ni cursor-following gimmicks. Si en el futuro aparece una interacción puntual que realmente aporte a la experiencia 3D, **primero se propone y se espera la aprobación del Founder** antes de implementarla.
6. **Sin Privacy Policy ni Terms** (puntos 8 y 9 del launch gate) aunque los formularios ya piden datos personales cuando `NEXT_PUBLIC_HO_MODE=live`. El texto del flujo dice "Usaremos tus datos solo para gestionar...", que debe respaldarse con una política real antes de abrir al público. Redactarla y revisarla es decisión del dueño (no es asesoría legal).

**Sin conflicto técnico:** este estándar no contradice la arquitectura, la seguridad ni los modos `off`/`demo`/`live`; `off` sigue siendo el valor por defecto seguro.

## 8. Cómo se aplica
Antes de dar por terminada cualquier pantalla pública o pieza de copy, comprobar:
1. ¿Algún dato, cifra, reseña o foto no proviene de H&O? Si es así, no va.
2. ¿Cada titular dice algo real y específico sobre H&O?
3. ¿Cada animación pasó el filtro de movimiento (frecuencia, propósito, velocidad, función) y respeta `prefers-reduced-motion`?
4. ¿Se ve como H&O (paleta e identidad vigentes) y no como una plantilla?
5. ¿Hay algún contenido TEST, placeholder o marca de generador visible?

## Contenido oficial entregado por H&O (NO reemplazar por copy genérico)
- **Sección "Sobre nosotros"** (`src/components/About.tsx`, párrafo bajo el título "Tu auto en buenas manos"). Texto entregado directamente por H&O el 2026-10-04; es contenido real y aprobado, no placeholder. Debe conservarse **literalmente** (sin resumir ni reinterpretar), también durante el Visual/Immersive Pass; se puede cambiar su composición y movimiento, no sus palabras:
  > Somos Diego Hofer y Cristóbal Hofer, hermanos y fundadores de HO Motors. Compartimos una pasión por el mundo automotriz y creamos este proyecto para entregar un servicio cercano, confiable y transparente. Nuestro objetivo es hacer más fácil todo lo relacionado con tu vehículo, acompañándote con soluciones simples, atención personalizada y compromiso en cada trabajo.
- Cualquier cambio futuro a este texto requiere aprobación del Founder / H&O.
