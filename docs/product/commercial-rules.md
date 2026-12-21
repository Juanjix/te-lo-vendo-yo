# Reglas comerciales

**Fuente:** Mariano Vita, modelo v2 (21 de diciembre de 2026). Reemplaza las reglas BR-01 a BR-07 de [business-rules.md](../discovery/business-rules.md).
**Estado de cada regla:** ✅ confirmada · 🟡 propuesta por Mariano, falta revisión legal · ⛔ sin definir, no se supone.

## 1. Servicio profesional

| ID | Regla | Estado |
|---|---|---|
| SV-01 | COP 1.000.000 por máquina | ✅ |
| SV-02 | Se paga por adelantado | ✅ |
| SV-03 | Es independiente de que la máquina se venda | ✅ |
| SV-04 | No se descuenta de la comisión | ✅ |
| SV-05 | No es reembolsable | 🟡 |
| SV-06 | Dura 180 días. Termina por venta o por vencimiento | ✅ |
| SV-07 | Fecha en que empiezan los 180 días | ⛔ Se registra explícitamente; no se deduce de ningún otro hecho |
| SV-08 | La renovación se evalúa caso por caso. Nunca es automática | ✅ |
| SV-09 | No exige exclusividad: el propietario puede vender por su cuenta | ✅ |
| SV-10 | Incluye publicidad. El presupuesto se fija internamente y no es ilimitado | ✅ |
| SV-11 | Incluye el traslado en la zona habitual. Fuera de ella hay un costo adicional | ✅ el principio · ⛔ la zona y la tarifa |

### Paquetes

| Máquinas | Total | Por máquina |
|---|---|---|
| 1 | COP 1.000.000 | 1.000.000 |
| 2 | COP 1.800.000 | 900.000 |
| 3 | COP 2.500.000 | 833.333 aprox. |
| 5 | COP 4.000.000 | 800.000 |

- Para **4 máquinas, o más de 5**, no hay precio definido: se hace una propuesta a medida. La plataforma no interpola.
- El precio por máquina es informativo. En un paquete de 3 el total es exacto y la división no, así que **manda el total**.
- Cambiar un precio no altera lo ya contratado: cada orden guarda su copia.

## 2. Comisión

| ID | Regla | Estado |
|---|---|---|
| CM-01 | 4% del **precio real de cierre**, no del publicado | ✅ |
| CM-02 | Se suma al servicio | ✅ |
| CM-03 | Si el propietario vende a **su propio comprador**: cero | ✅ |
| CM-04 | Si el comprador fue captado, atendido o presentado por TE LO VENDO YO, corresponde evaluar el 4%, **aunque cierren directo** | ✅ |
| CM-05 | En una disputa, el sistema no decide quién debe qué: guarda la evidencia y una persona resuelve | ✅ |
| CM-06 | Redondeo al peso más cercano, mitad hacia arriba | Supuesto técnico (D-COM-05) |
| CM-07 | ¿El 4% vale también para carros y camionetas? | ⛔ |
| CM-08 | Cuándo se cobra la comisión | ⛔ |
| CM-09 | Cuánto tiempo después de presentado un comprador sigue contando para TE LO VENDO YO | ⛔ Necesita contrato |

## 3. Quién aportó al comprador

Cada venta tiene una **atribución**, y la decide siempre una persona, con un motivo escrito:

| Atribución | Qué quiere decir | Comisión |
|---|---|---|
| Por revisar | Nadie lo decidió todavía. Así nace toda venta con un interesado atendido | Solo una estimación |
| De TE LO VENDO YO | Comprador captado, atendido o presentado por el equipo | 4%, salvo excepción explicada |
| Del propietario | Comprador propio del propietario | Ninguna. El sistema no deja registrarla |

**Evidencia** que se muestra para decidir: origen del interesado, fecha del primer contacto, fecha de presentación al propietario, visitas, ofertas y otros interesados atendidos por la misma máquina. **La evidencia informa; no decide.**

### Casos

| Caso | Qué se hace |
|---|---|
| El comprador llegó por la web y cerró con el equipo | Se confirma la venta desde la oportunidad y se atribuye a TE LO VENDO YO |
| El propietario la vendió a un conocido y nadie había preguntado | «La vendió el propietario». Queda atribuida al propietario, comisión cero |
| El propietario dice que la vendió solo, pero el equipo atendió interesados | Queda **por revisar**, con la lista de quienes preguntaron |
| Resulta que el comprador era uno de los presentados | Se anula el registro, se reabre la oportunidad de esa persona y se confirma la venta desde ahí. Todo queda en el historial |
| Hay desacuerdo | Queda por revisar mientras se resuelve. No hace falta decidir ese día |
| Se atribuyó mal | Se anula la comisión, se cambia la atribución con un motivo y se registra de nuevo. Nada se borra |

## 4. Calificar a un comprador

Se registra lo que la persona contó: si el interés es serio, en qué plazo quiere comprar, para qué la quiere y qué presupuesto menciona.

**No es una verificación de solvencia.** No se piden ni se guardan extractos, cuentas, ingresos ni documentos financieros, y nadie queda descartado automáticamente.

## 5. Cómo se cambian estas reglas

| Regla | Dónde vive | Cómo se cambia |
|---|---|---|
| 4% | Tabla `commission_terms`, con fecha de vigencia | Agregando una condición nueva, desde la base: `select private.set_commission_terms(400, '2027-01-01', 'acuerdo del …');` |
| Excepción en una venta puntual | La comisión de esa venta | En pantalla, con una nota obligatoria |
| Servicio y paquetes | Este documento | Se implementa en RFC-006.1, con el mismo criterio |

Una comisión ya registrada **conserva la condición con la que se acordó**.
