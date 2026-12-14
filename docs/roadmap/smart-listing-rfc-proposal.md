# Propuesta de RFC dedicado: Smart Listing

**RFC:** RFC-002, Addendum 001 · **Estado:** propuesta. **No se inicia sin aprobación explícita.**

## 1. Dependencias

```mermaid
flowchart LR
  R3[RFC-003<br/>Datos, Auth, RLS] --> SL0
  R5[RFC-005<br/>Inventario, media, catálogo] --> SL1
  R6[RFC-006<br/>Acuerdos y autorización comercial] --> SL1
  SL0[RFC-SL-0<br/>Descubrimiento y prototipos UX] --> SL1[RFC-SL-1<br/>MVP: borradores, fotos Nivel 1, moderación]
  SL1 --> SL2[RFC-SL-2<br/>Correcciones, métricas, endurecimiento]
  SL2 --> SL3[RFC-SL-3<br/>Heurísticas Nivel 2]
  SL3 -.opcional.-> SL4[RFC-SL-4<br/>IA asistida Nivel 3]
  LEG[[Revisión legal D-SL-LEG-*]] --> SL1
  COM[[Decisiones D-SL-COM-*]] --> SL1
```

| Dependencia | Por qué |
|---|---|
| RFC-003 | Autenticación (personal y propietarios), RLS, Storage privado |
| RFC-005 | Modelo de publicación, proyección pública, canalización de media |
| RFC-006 | Autorización comercial y acuerdos |
| Legal | Titularidad, mandato electrónico, derechos de imagen, retención |
| Comercial | Costo y comisión de la modalidad B |

**Ajuste recomendado al roadmap:** diseñar el modelo de RFC-003 y RFC-005 ya con el **modelo unificado versionado** (revisiones + proyección pública) para no migrar después. Ver [implementation-roadmap](implementation-roadmap.md).

## 2. Alcance propuesto

### RFC-SL-0 · Descubrimiento y prototipos (sin backend)
- Prototipos de alta fidelidad de las 10 pantallas listadas en los [requisitos](../design/guided-asset-onboarding-requirements.md#9-prototipos-futuros-no-requeridos-en-rfc-002).
- Prueba con 5–8 propietarios reales de maquinaria y vehículos, en sus celulares.
- Prueba técnica de captura en iOS Safari y Android Chrome reales (`input capture` vs. `getUserMedia`).
- Definición de esquemas y tomas para 2 categorías piloto (D-SL-OPS-02).

### RFC-SL-1 · MVP
- Portal `app/(owner)` con autenticación sin contraseña.
- Borradores en servidor con guardado por paso y recuperación.
- Subida privada firmada, validación de Nivel 1, eliminación de metadatos, cuotas y límites.
- Vista previa, envío y estados de moderación.
- Cola de moderación con revisión por toma, aprobar/rechazar, autorización comercial y publicación.

### RFC-SL-2 · Correcciones y medición
- Pedidos de corrección por campo y toma; reenvío parcial.
- Métricas del [addendum §7](../discovery/smart-listing-product-addendum.md#7-métricas-de-éxito-propuestas).
- Limpieza de borradores abandonados según política aprobada.

### RFC-SL-3 / SL-4 · Calidad avanzada
- Heurísticas de desenfoque y exposición como sugerencias.
- IA asistida solo tras evaluar privacidad, costo, latencia y precisión de un proveedor.

## 3. Criterios de aceptación del MVP (RFC-SL-1)

- Un propietario de la categoría piloto completa el alta en el celular, cierra el navegador a mitad y retoma sin perder datos ni fotos subidas.
- La cámara no es el único camino: se puede completar eligiendo fotos de la galería o desde la computadora.
- Ninguna foto o documento no aprobado es accesible públicamente (prueba automatizada contra el Storage público).
- Un propietario no puede ver ni modificar envíos de otro (pruebas RLS).
- Las fotos publicadas no tienen EXIF/GPS.
- Aprobar un envío no lo publica sin una autorización comercial registrada.
- Pruebas en iOS Safari y Android Chrome **reales**.

## 4. No objetivos del MVP

App nativa, IA, heurísticas automáticas, publicación por el propietario sin moderación, pagos en línea, todas las categorías a la vez, panel con estadísticas para el propietario.

## 5. Riesgos

| Riesgo | Mitigación |
|---|---|
| Fotos de baja calidad saturan la moderación | Guía visual fuerte, Nivel 1 estricto en lo objetivo, categorías piloto |
| Propietarios sin correo o con poca experiencia digital | Evaluar acceso por celular; ayuda asistida por WhatsApp; modalidad A siempre disponible |
| Costo de almacenamiento de video | Límites de duración y tamaño; video opcional |
| Fraude de titularidad | Verificación documental humana; la tecnología no la prueba |
| Ambigüedad comercial | No se abre al público sin D-SL-COM-01 y D-SL-COM-02 cerradas |
