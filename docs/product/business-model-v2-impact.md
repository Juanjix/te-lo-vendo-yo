# Impacto del modelo de negocio v2

Comparación entre lo que RFC-006 suponía y lo que Mariano definió el 21 de diciembre de 2026.

## 1. Resumen

RFC-006 no se descarta: la bandeja, las oportunidades, los seguimientos, las ofertas y las reservas sirven tal cual. Cambió la forma de **registrar una venta y su comisión**. La contratación del servicio profesional no existía y queda para RFC-006.1.

## 2. Qué chocaba y cómo se resolvió

| Tema | Antes | Modelo v2 | Qué se hizo |
|---|---|---|---|
| Comisión | Sin porcentaje sugerido; se escribía cada vez | 4% del precio real de cierre | Condición configurable, con vigencia. La pantalla la ofrece ya calculada |
| Otra comisión | Libre | Es una excepción | Permitida, con una nota obligatoria |
| Quién aportó al comprador | No se registraba | Define si hay comisión | Atribución con motivo, evidencia e historial |
| Venta del propietario | Imposible de registrar: toda venta exigía una oportunidad | Permitida, comisión cero | Registro propio, con precio opcional |
| «Marcar como vendido» | Cambiaba el estado sin dejar registro | Hay que saber cómo terminó cada máquina | Reemplazado por «La vendió el propietario». La base rechaza el atajo |
| Ventas en los reportes | Una sola cifra | Distinguir resultados | Ventas del equipo, del propietario y por revisar, separadas |
| Interesado | Solo etapa y notas | Calificación comercial | Interés, plazo, intención y presupuesto, sin datos financieros |
| Presentación al propietario | Una nota libre | Es evidencia | Actividad propia, con fecha |
| Autorización comercial | Obligatoria para vender | La venta del propietario no depende de ella | Se exige solo si vendió el equipo |
| Moneda | COP o USD, sin conversión | COP | Sin cambios. No se aplica a ventas del propietario sin precio |

## 3. Qué sigue igual

Segundo factor, permisos, interruptores, auditoría, protección contra duplicados y cambios simultáneos, catálogo, portal de propietarios, revisión y diseño visual.

## 4. Qué queda desactualizado, sin tocar

| Qué | Por qué no se cambió | Cuándo |
|---|---|---|
| Textos de `/vender` y la portada | No mencionan precio, 4% ni 180 días. Publicarlos exige revisión legal | RFC-006.3 |
| La modalidad del prototipo «Lo hacemos por vos» | Sigue siendo correcta como idea; el pedido llega a la bandeja | RFC-006.1 |
| `src/domain/reference/` | Es la referencia de V5: allí la producción **no** incluía pauta, al revés que ahora | Se retira en RFC-006.3 |
| Dron en textos públicos | Sigue pendiente (D-OPS-03) | RFC-006.3 |

## 5. Efecto en los datos

- **Producción:** ninguno. RFC-006 no está desplegado y no hay ventas cargadas.
- **Base local:** las ventas de prueba quedaron «por revisar», que es el valor inicial. Ninguna se atribuyó automáticamente.
- Las migraciones del modelo v2 son **nuevas** y van después de las de RFC-006. No se editó ninguna anterior.

## 6. Riesgos que trae

| Riesgo | Mitigación | Queda abierto |
|---|---|---|
| Cobrar un 4% que el contrato no respalda | El sistema registra y no reclama; exige indicar de dónde sale la condición | El contrato (decisión 17) |
| Que el propietario diga «la vendí solo» | Se listan los interesados atendidos y la venta queda por revisar | Depende de registrar cada contacto y presentación |
| Atribuir para cerrar rápido | Motivo obligatorio, autoría e historial | Hoy una sola persona puede atribuir y confirmar la comisión |
| Confundir valor vendido con ingreso | Cifras separadas y rotuladas | — |
