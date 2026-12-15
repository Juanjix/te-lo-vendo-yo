# Índice de revisión visual

**RFC:** RFC-002.1 · Todas las rutas son relativas a la raíz del repositorio. Capturas en Chromium local (compilación de producción); las de página completa terminan en `.png` y las de la primera pantalla en `-viewport.png`.

## Cómo verlo en vivo

```bash
pnpm install
pnpm build
TLV_ENABLE_PROTOTYPES=true TLV_ENABLE_DESIGN_LAB=true pnpm start --port 3000
```

| Pantalla | URL local |
|---|---|
| Portada | http://localhost:3000/ |
| Ficha de maquinaria | http://localhost:3000/preview/ficha-activo |
| Ficha de vehículo | http://localhost:3000/preview/ficha-activo?tipo=vehiculo |
| Vender: dos modalidades | http://localhost:3000/vender |
| Servicio completo (formulario) | http://localhost:3000/vender#formulario |
| Smart Listing | http://localhost:3000/preview/publicar |
| Motion Lab | http://localhost:3000/preview/motion-lab |
| Motion Lab con Lenis | http://localhost:3000/preview/motion-lab?suavizado=lenis |
| Design Lab (marca y tokens) | http://localhost:3000/design-lab |

En `pnpm dev` los prototipos y el Design Lab se habilitan solos. Para ver la versión sin movimiento, activar «Reducir movimiento» en el sistema operativo.

## Videos

- Smart Listing, 390 px: `evidence/rfc-002.1/after/video/smart-listing-390.mp4`
- Motion Lab, 1440 px: `evidence/rfc-002.1/after/video/motion-lab-1440.mp4`

## Antes y después

| Pantalla | 390 | 1440 |
|---|---|---|
| home | `evidence/rfc-002.1/comparisons/390-mobile-home.png` | `evidence/rfc-002.1/comparisons/1440-desktop-home.png` |
| vender | `evidence/rfc-002.1/comparisons/390-mobile-vender.png` | `evidence/rfc-002.1/comparisons/1440-desktop-vender.png` |
| ficha-maquinaria | `evidence/rfc-002.1/comparisons/390-mobile-ficha-maquinaria.png` | `evidence/rfc-002.1/comparisons/1440-desktop-ficha-maquinaria.png` |
| ficha-vehiculo | `evidence/rfc-002.1/comparisons/390-mobile-ficha-vehiculo.png` | `evidence/rfc-002.1/comparisons/1440-desktop-ficha-vehiculo.png` |

Capturas «antes» completas: `evidence/rfc-002.1/before/` (copia de RFC-002, etiqueta `rfc-002-baseline`).

## Dirección creativa y marca

- Tablero de las 3 direcciones: `evidence/rfc-002.1/directions/creative-directions-board.png`
- Variantes del logotipo: `evidence/rfc-002.1/after/1440-desktop/marca-variantes.png`

## Capturas por pantalla y ancho

### 390-mobile

- `evidence/rfc-002.1/after/390-mobile/design-lab-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/design-lab.png`
- `evidence/rfc-002.1/after/390-mobile/ficha-maquinaria-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/ficha-maquinaria.png`
- `evidence/rfc-002.1/after/390-mobile/ficha-vehiculo-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/ficha-vehiculo.png`
- `evidence/rfc-002.1/after/390-mobile/home-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/home.png`
- `evidence/rfc-002.1/after/390-mobile/menu-abierto.png`
- `evidence/rfc-002.1/after/390-mobile/motion-escena-1.png`
- `evidence/rfc-002.1/after/390-mobile/motion-escena-2.png`
- `evidence/rfc-002.1/after/390-mobile/motion-escena-3.png`
- `evidence/rfc-002.1/after/390-mobile/motion-escena-4.png`
- `evidence/rfc-002.1/after/390-mobile/motion-escena-5.png`
- `evidence/rfc-002.1/after/390-mobile/motion-reducido.png`
- `evidence/rfc-002.1/after/390-mobile/publicar-inicio-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/publicar-inicio.png`
- `evidence/rfc-002.1/after/390-mobile/sl-0-inicio-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-0-inicio.png`
- `evidence/rfc-002.1/after/390-mobile/sl-1-tipo-error-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-1-tipo-error.png`
- `evidence/rfc-002.1/after/390-mobile/sl-1-tipo-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-1-tipo.png`
- `evidence/rfc-002.1/after/390-mobile/sl-2-datos-errores-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-2-datos-errores.png`
- `evidence/rfc-002.1/after/390-mobile/sl-2-datos-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-2-datos.png`
- `evidence/rfc-002.1/after/390-mobile/sl-3-estado-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-3-estado.png`
- `evidence/rfc-002.1/after/390-mobile/sl-4-preparacion-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-4-preparacion.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-completas-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-completas.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-faltan-obligatorias-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-faltan-obligatorias.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-inicio-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-inicio.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-interrumpida-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-interrumpida.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-invalida-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-invalida.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-movida-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-movida.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-poca-luz-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-5-fotos-poca-luz.png`
- `evidence/rfc-002.1/after/390-mobile/sl-6-precio-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-6-precio.png`
- `evidence/rfc-002.1/after/390-mobile/sl-7-contacto-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-7-contacto.png`
- `evidence/rfc-002.1/after/390-mobile/sl-8-error-envio-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-8-error-envio.png`
- `evidence/rfc-002.1/after/390-mobile/sl-8-vista-previa-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-8-vista-previa.png`
- `evidence/rfc-002.1/after/390-mobile/sl-9-confirmacion-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/sl-9-confirmacion.png`
- `evidence/rfc-002.1/after/390-mobile/vender-errores.png`
- `evidence/rfc-002.1/after/390-mobile/vender-viewport.png`
- `evidence/rfc-002.1/after/390-mobile/vender.png`

### 768-tablet

- `evidence/rfc-002.1/after/768-tablet/design-lab-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/design-lab.png`
- `evidence/rfc-002.1/after/768-tablet/ficha-maquinaria-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/ficha-maquinaria.png`
- `evidence/rfc-002.1/after/768-tablet/ficha-vehiculo-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/ficha-vehiculo.png`
- `evidence/rfc-002.1/after/768-tablet/home-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/home.png`
- `evidence/rfc-002.1/after/768-tablet/motion-escena-1.png`
- `evidence/rfc-002.1/after/768-tablet/motion-escena-2.png`
- `evidence/rfc-002.1/after/768-tablet/motion-escena-3.png`
- `evidence/rfc-002.1/after/768-tablet/motion-escena-4.png`
- `evidence/rfc-002.1/after/768-tablet/motion-escena-5.png`
- `evidence/rfc-002.1/after/768-tablet/motion-reducido.png`
- `evidence/rfc-002.1/after/768-tablet/publicar-inicio-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/publicar-inicio.png`
- `evidence/rfc-002.1/after/768-tablet/sl-0-inicio-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-0-inicio.png`
- `evidence/rfc-002.1/after/768-tablet/sl-1-tipo-error-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-1-tipo-error.png`
- `evidence/rfc-002.1/after/768-tablet/sl-1-tipo-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-1-tipo.png`
- `evidence/rfc-002.1/after/768-tablet/sl-2-datos-errores-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-2-datos-errores.png`
- `evidence/rfc-002.1/after/768-tablet/sl-2-datos-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-2-datos.png`
- `evidence/rfc-002.1/after/768-tablet/sl-3-estado-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-3-estado.png`
- `evidence/rfc-002.1/after/768-tablet/sl-4-preparacion-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-4-preparacion.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-completas-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-completas.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-faltan-obligatorias-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-faltan-obligatorias.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-inicio-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-inicio.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-interrumpida-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-interrumpida.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-invalida-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-invalida.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-movida-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-movida.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-poca-luz-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-5-fotos-poca-luz.png`
- `evidence/rfc-002.1/after/768-tablet/sl-6-precio-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-6-precio.png`
- `evidence/rfc-002.1/after/768-tablet/sl-7-contacto-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-7-contacto.png`
- `evidence/rfc-002.1/after/768-tablet/sl-8-error-envio-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-8-error-envio.png`
- `evidence/rfc-002.1/after/768-tablet/sl-8-vista-previa-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-8-vista-previa.png`
- `evidence/rfc-002.1/after/768-tablet/sl-9-confirmacion-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/sl-9-confirmacion.png`
- `evidence/rfc-002.1/after/768-tablet/vender-viewport.png`
- `evidence/rfc-002.1/after/768-tablet/vender.png`

### 1440-desktop

- `evidence/rfc-002.1/after/1440-desktop/design-lab-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/design-lab.png`
- `evidence/rfc-002.1/after/1440-desktop/ficha-maquinaria-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/ficha-maquinaria.png`
- `evidence/rfc-002.1/after/1440-desktop/ficha-vehiculo-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/ficha-vehiculo.png`
- `evidence/rfc-002.1/after/1440-desktop/home-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/home.png`
- `evidence/rfc-002.1/after/1440-desktop/marca-variantes.png`
- `evidence/rfc-002.1/after/1440-desktop/motion-0.png`
- `evidence/rfc-002.1/after/1440-desktop/motion-100.png`
- `evidence/rfc-002.1/after/1440-desktop/motion-25.png`
- `evidence/rfc-002.1/after/1440-desktop/motion-50.png`
- `evidence/rfc-002.1/after/1440-desktop/motion-75.png`
- `evidence/rfc-002.1/after/1440-desktop/motion-reducido.png`
- `evidence/rfc-002.1/after/1440-desktop/publicar-inicio-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/publicar-inicio.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-0-inicio-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-0-inicio.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-1-tipo-error-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-1-tipo-error.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-1-tipo-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-1-tipo.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-2-datos-errores-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-2-datos-errores.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-2-datos-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-2-datos.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-3-estado-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-3-estado.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-4-preparacion-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-4-preparacion.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-completas-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-completas.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-faltan-obligatorias-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-faltan-obligatorias.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-inicio-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-inicio.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-interrumpida-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-interrumpida.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-invalida-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-invalida.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-movida-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-movida.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-poca-luz-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-5-fotos-poca-luz.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-6-precio-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-6-precio.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-7-contacto-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-7-contacto.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-8-error-envio-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-8-error-envio.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-8-vista-previa-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-8-vista-previa.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-9-confirmacion-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/sl-9-confirmacion.png`
- `evidence/rfc-002.1/after/1440-desktop/vender-viewport.png`
- `evidence/rfc-002.1/after/1440-desktop/vender.png`

## Guía de nombres de Smart Listing

| Archivo | Estado |
|---|---|
| `sl-0-inicio` | Introducción y control de borrador simulado |
| `sl-1-tipo-error` | Validación: sin categoría |
| `sl-1-tipo` | Selección de activo |
| `sl-2-datos-errores` | Datos básicos con resumen de errores |
| `sl-2-datos` | Datos básicos (maquinaria) |
| `sl-3-estado` | Estado, uso, mantenimiento, defectos |
| `sl-4-preparacion` | Preparación y seguridad |
| `sl-5-fotos-inicio` | Fotografía guiada, primera toma |
| `sl-5-fotos-poca-luz` | Advertencia de poca luz |
| `sl-5-fotos-movida` | Advertencia de foto movida |
| `sl-5-fotos-invalida` | Archivo no válido |
| `sl-5-fotos-interrumpida` | Carga interrumpida, reintentar |
| `sl-5-fotos-faltan-obligatorias` | Faltan tomas obligatorias |
| `sl-5-fotos-completas` | Todas las obligatorias listas |
| `sl-6-precio` | Precio y ubicación |
| `sl-7-contacto` | Datos del propietario (simulado) |
| `sl-8-vista-previa` | Vista previa con componentes públicos |
| `sl-8-error-envio` | Error de envío simulado |
| `sl-9-confirmacion` | Confirmación |

## Motion Lab

- Escritorio y tableta: `motion-0/25/50/75/100.png` (porcentaje del recorrido de la escena fijada).
- Móvil: `motion-escena-1..5.png` (una por escena, sin fijar).
- Movimiento reducido: `motion-reducido.png` (página completa, versión estática y cuadros fijos).

## RFC-002.2 — Industrial Cinema

Rutas locales (con `TLV_ENABLE_PROTOTYPES=true`): `/preview/assembly-3d`, `/preview/assembly-sequence`, `/preview/cinematic-home`, banco interno `/preview/assembly-3d/estudio?t=0`.

- Comparación SVG vs 3D vs secuencia (100 %): `evidence/rfc-002.2/comparisons/svg-vs-3d-vs-secuencia-100.png`
- WebGL vs Cycles (Presencia): `evidence/rfc-002.2/comparisons/webgl-vs-cycles-presencia.png`
- Banco de estudio (máquina completa, despiece, look técnico, look potencia, perfil final): `evidence/rfc-002.2/screenshots/estudio-*.png`
- Videos: `evidence/rfc-002.2/video/assembly-3d-1440.mp4`, `secuencia-1440.mp4`, `cinematic-home-1440.mp4`
- Medición: `evidence/rfc-002.2/perf/assembly-performance.json`

Nombres: `a3d-*` tiempo real, `secuencia-*` render, `cine-*` portada; `-0/25/50/75/100` = porcentaje del recorrido (escritorio y tableta); `-escena-1..5` = móvil; `*-reducido` = movimiento reducido; `a3d-sin-webgl` = fallo de WebGL.

### 1440-desktop

- `evidence/rfc-002.2/screenshots/1440-desktop/a3d-0.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/a3d-100.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/a3d-25.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/a3d-50.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/a3d-75.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/a3d-inicio.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/a3d-reducido.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/a3d-sin-webgl.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/cine-0.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/cine-100.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/cine-25.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/cine-50.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/cine-75.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/cine-completa-reducido.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/cine-hero.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/secuencia-0.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/secuencia-100.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/secuencia-25.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/secuencia-50.png`
- `evidence/rfc-002.2/screenshots/1440-desktop/secuencia-75.png`

### 768-tablet

- `evidence/rfc-002.2/screenshots/768-tablet/a3d-0.png`
- `evidence/rfc-002.2/screenshots/768-tablet/a3d-100.png`
- `evidence/rfc-002.2/screenshots/768-tablet/a3d-25.png`
- `evidence/rfc-002.2/screenshots/768-tablet/a3d-50.png`
- `evidence/rfc-002.2/screenshots/768-tablet/a3d-75.png`
- `evidence/rfc-002.2/screenshots/768-tablet/a3d-inicio.png`
- `evidence/rfc-002.2/screenshots/768-tablet/a3d-reducido.png`
- `evidence/rfc-002.2/screenshots/768-tablet/a3d-sin-webgl.png`
- `evidence/rfc-002.2/screenshots/768-tablet/cine-0.png`
- `evidence/rfc-002.2/screenshots/768-tablet/cine-100.png`
- `evidence/rfc-002.2/screenshots/768-tablet/cine-25.png`
- `evidence/rfc-002.2/screenshots/768-tablet/cine-50.png`
- `evidence/rfc-002.2/screenshots/768-tablet/cine-75.png`
- `evidence/rfc-002.2/screenshots/768-tablet/cine-completa-reducido.png`
- `evidence/rfc-002.2/screenshots/768-tablet/cine-hero.png`
- `evidence/rfc-002.2/screenshots/768-tablet/secuencia-0.png`
- `evidence/rfc-002.2/screenshots/768-tablet/secuencia-100.png`
- `evidence/rfc-002.2/screenshots/768-tablet/secuencia-25.png`
- `evidence/rfc-002.2/screenshots/768-tablet/secuencia-50.png`
- `evidence/rfc-002.2/screenshots/768-tablet/secuencia-75.png`

### 390-mobile

- `evidence/rfc-002.2/screenshots/390-mobile/a3d-escena-1.png`
- `evidence/rfc-002.2/screenshots/390-mobile/a3d-escena-2.png`
- `evidence/rfc-002.2/screenshots/390-mobile/a3d-escena-3.png`
- `evidence/rfc-002.2/screenshots/390-mobile/a3d-escena-4.png`
- `evidence/rfc-002.2/screenshots/390-mobile/a3d-escena-5.png`
- `evidence/rfc-002.2/screenshots/390-mobile/a3d-inicio.png`
- `evidence/rfc-002.2/screenshots/390-mobile/a3d-reducido.png`
- `evidence/rfc-002.2/screenshots/390-mobile/a3d-sin-webgl.png`
- `evidence/rfc-002.2/screenshots/390-mobile/cine-completa-reducido.png`
- `evidence/rfc-002.2/screenshots/390-mobile/cine-escena-1.png`
- `evidence/rfc-002.2/screenshots/390-mobile/cine-escena-2.png`
- `evidence/rfc-002.2/screenshots/390-mobile/cine-escena-3.png`
- `evidence/rfc-002.2/screenshots/390-mobile/cine-escena-4.png`
- `evidence/rfc-002.2/screenshots/390-mobile/cine-escena-5.png`
- `evidence/rfc-002.2/screenshots/390-mobile/cine-hero.png`
- `evidence/rfc-002.2/screenshots/390-mobile/secuencia-escena-1.png`
- `evidence/rfc-002.2/screenshots/390-mobile/secuencia-escena-2.png`
- `evidence/rfc-002.2/screenshots/390-mobile/secuencia-escena-3.png`
- `evidence/rfc-002.2/screenshots/390-mobile/secuencia-escena-4.png`
- `evidence/rfc-002.2/screenshots/390-mobile/secuencia-escena-5.png`

## RFC-002.3 — Portada candidata

Arranque: `pnpm build && TLV_ENABLE_PROTOTYPES=true pnpm start --port 3000` → `http://localhost:3000/preview/home-final` (comparar con `/`, `/preview/cinematic-home`).

- Héroes 002.1 / 002.2 / 002.3: `evidence/rfc-002.3/comparisons/hero-1440-desktop.png`, `hero-390-mobile.png`
- Estados 0–100 %: `evidence/rfc-002.3/comparisons/estados-0-25-50-75-100-desktop.png`
- Videos: `evidence/rfc-002.3/video/home-final-1440.mp4`, `home-final-390.mp4`
- Rendimiento: `evidence/rfc-002.3/perf/home-final-performance.json`

### 1440-desktop

- `evidence/rfc-002.3/screenshots/1440-desktop/estado-0.png`
- `evidence/rfc-002.3/screenshots/1440-desktop/estado-100.png`
- `evidence/rfc-002.3/screenshots/1440-desktop/estado-25.png`
- `evidence/rfc-002.3/screenshots/1440-desktop/estado-50.png`
- `evidence/rfc-002.3/screenshots/1440-desktop/estado-75.png`
- `evidence/rfc-002.3/screenshots/1440-desktop/hero-rfc-002-1.png`
- `evidence/rfc-002.3/screenshots/1440-desktop/hero-rfc-002-2.png`
- `evidence/rfc-002.3/screenshots/1440-desktop/hero-rfc-002-3.png`
- `evidence/rfc-002.3/screenshots/1440-desktop/pagina-completa-reducido.png`
- `evidence/rfc-002.3/screenshots/1440-desktop/vehiculos-y-maquinaria-a.png`
- `evidence/rfc-002.3/screenshots/1440-desktop/vehiculos-y-maquinaria-b.png`

### 390-mobile

- `evidence/rfc-002.3/screenshots/390-mobile/escena-1.png`
- `evidence/rfc-002.3/screenshots/390-mobile/escena-2.png`
- `evidence/rfc-002.3/screenshots/390-mobile/escena-3.png`
- `evidence/rfc-002.3/screenshots/390-mobile/escena-4.png`
- `evidence/rfc-002.3/screenshots/390-mobile/escena-5.png`
- `evidence/rfc-002.3/screenshots/390-mobile/hero-rfc-002-1.png`
- `evidence/rfc-002.3/screenshots/390-mobile/hero-rfc-002-2.png`
- `evidence/rfc-002.3/screenshots/390-mobile/hero-rfc-002-3.png`
- `evidence/rfc-002.3/screenshots/390-mobile/pagina-completa-reducido.png`
- `evidence/rfc-002.3/screenshots/390-mobile/vehiculos-y-maquinaria-a.png`
- `evidence/rfc-002.3/screenshots/390-mobile/vehiculos-y-maquinaria-b.png`

### 768-tablet

- `evidence/rfc-002.3/screenshots/768-tablet/estado-0.png`
- `evidence/rfc-002.3/screenshots/768-tablet/estado-100.png`
- `evidence/rfc-002.3/screenshots/768-tablet/estado-25.png`
- `evidence/rfc-002.3/screenshots/768-tablet/estado-50.png`
- `evidence/rfc-002.3/screenshots/768-tablet/estado-75.png`
- `evidence/rfc-002.3/screenshots/768-tablet/hero-rfc-002-1.png`
- `evidence/rfc-002.3/screenshots/768-tablet/hero-rfc-002-2.png`
- `evidence/rfc-002.3/screenshots/768-tablet/hero-rfc-002-3.png`
- `evidence/rfc-002.3/screenshots/768-tablet/pagina-completa-reducido.png`
- `evidence/rfc-002.3/screenshots/768-tablet/vehiculos-y-maquinaria-a.png`
- `evidence/rfc-002.3/screenshots/768-tablet/vehiculos-y-maquinaria-b.png`
