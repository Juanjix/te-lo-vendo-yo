# Verificación: hito 1 (cierre técnico, fotos e información)

29/12/2026. Rama `rfc-006.1-owner-acquisition` @ `6f2558f`, sin cambios de código en este hito.

## 1. Entorno de las E2E

| Control | Resultado |
| --- | --- |
| Base usada | Pila propia y descartable `tlv-e2e`: copia de `supabase/` con otro `project_id` y puertos 575xx, las 26 migraciones y `supabase/seed.sql` (sintético) |
| Por qué no la principal | Al encender Docker arrancan solas las pilas de otros dos proyectos, y una de ellas ocupa 54321–54324. Con los valores por defecto, las E2E «reales» habrían entrado en el Supabase de **otro proyecto**. La base principal de este proyecto no tenía volúmenes |
| Dataset de demostración | En `tlv-fresh` y `tlv-verify`. No se tocaron |
| Navegador | Chromium **1243** de la caché, con `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. Playwright 1.65.2 espera el 1255. **No es una certificación definitiva** |
| Modo | Un solo worker, un proyecto por vez, sin otros procesos pesados |
| Pruebas modificadas | **Ninguna**: ni aserciones ni tiempos de espera |

## 2. Resultados

| Corrida | Aprobadas | Fallidas | Omitidas | Sin correr |
| --- | --- | --- | --- | --- |
| `chromium` completa, con base | 151 | 2 | 65 | 2 |
| `mobile-chromium` completa, con base | 140 | 4 | 76 | — |
| Repetición: `owner-listing-leads` en desktop | **20** | 0 | — | — |
| Repetición: `rfc-005-security` y `smart-listing` en móvil, tras la anterior | 11 | 3 | — | — |
| `smart-listing` en móvil, sola, sin base | **6** | 0 | — | — |
| `smart-listing` en móvil, sola, con base | **6** | 0 | — | — |
| `rfc-005-security:261`, sola, en los dos proyectos | **2** | 0 | — | — |
| `rfc-005-security`, archivo completo, en móvil | **8** | 0 | — | — |
| Sin base (modo CI): `staff-auth`, `catalog-states` y `seller-modalities`, en los dos proyectos | **32** | 0 | — | — |

## 3. Cada fallo

| Prueba | Causa encontrada | Estado |
| --- | --- | --- |
| `owner-listing-leads` C1 (desktop) | El análisis de axe no terminó dentro de los 30 s de la prueba. Repetida: pasa | Entorno (máquina cargada) |
| `seller-modalities`, pedido de asesoría (los dos) | La prueba está escrita para correr **sin base** («This suite has no database»). Con base, la página no puede decir «probá de nuevo». En modo sin base pasa | Configuración: la prueba no tiene la guarda `test.skip(TLV_E2E_SUPABASE === '1')` que sí tienen `staff-auth` y `catalog-states` |
| `smart-listing` :49 y :131 (móvil) | Fallan solo después de `rfc-005-security` en la misma corrida. Solas, con base o sin ella, pasan | Dependencia del estado del servidor |
| `rfc-005-security:261` (móvil) | En la corrida larga: ingreso del equipo agotado (25 s), y en la repetición un `POST` de foto sin respuesta en 8 s. Sola y con su archivo completo, pasa en 3 s | Lentitud bajo carga acumulada. La swap pasó de 1 GB a 3,7 GB durante la corrida de móvil |

**Lo que no está demostrado:** una corrida móvil completa y limpia con el navegador exacto. Los fallos de móvil no se reproducen aislados, pero aparecieron dos veces en secuencias largas. Hasta tener esa corrida (CI o el navegador 1255), **las E2E de móvil no se dan por aprobadas**.

## 4. Omitidas (65 y 76)

Las omite la propia prueba, por diseño:

- capturas y evidencia opcionales (`screenshots`, `evidence-*`; necesitan `CAPTURE_SCREENSHOTS` o `TLV_EVIDENCE`);
- suites del modo sin base (`staff-auth`, `catalog-states`), que se corrieron aparte: 32 de 32;
- pruebas solo de escritorio o solo de móvil;
- las pruebas en serie que siguen a un fallo.

## 5. Para cerrar las E2E

- **Opción A (recomendada):** CI con los navegadores exactos. Requiere publicar la rama o abrir un PR: **necesita autorización**.
- **Opción B:** descargar Chromium 1255 (~150 MB, **necesita autorización**) y repetir la corrida de móvil completa en esta máquina, sola.
- **Propuesta de cambio de prueba (necesita aprobación):** agregar a `seller-modalities` la misma guarda de modo que ya tienen `staff-auth` y `catalog-states`. No quita ninguna aserción: la prueba sigue corriendo en el modo para el que está escrita.

## 6. Fotos y contenido

Ver [image-quality-report.md](image-quality-report.md), [catalog-content-audit.md](catalog-content-audit.md) y [visual-assets-audit.md](visual-assets-audit.md).

## 7. Recursos

Disco libre: 13 GB al empezar → 9,2 GB en el pico → 10 GB al final. Swap: 1 GB → 3,7 GB. `tlv-e2e` quedó detenida, con sus volúmenes. Los contenedores de los otros dos proyectos arrancaron solos con Docker y no se tocaron.
