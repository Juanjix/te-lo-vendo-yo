# Comisiones (RFC-006, modelo v2)

La plataforma **registra** comisiones. No factura, no cobra ni mueve dinero.

## 1. Condición vigente

`commission_terms` guarda el porcentaje con su fecha de vigencia y de dónde sale. Hoy tiene una fila: 4% (400 puntos básicos) del precio final. Para cambiarla se **agrega** otra fila desde la base:

```sql
select private.set_commission_terms(400, '2027-01-01', 'acuerdo del …');
```

Se aplica la condición vigente **en la fecha de cierre**. No está en el código ni en una variable, y ninguna función de la API la modifica.

## 2. Estados

```mermaid
stateDiagram-v2
  [*] --> estimated: atribución por revisar o de TLV
  [*] --> agreed: solo atribución de TLV
  estimated --> agreed: se registra de nuevo
  agreed --> confirmed: dos pasos
  estimated --> void: con motivo
  agreed --> void: con motivo
  confirmed --> void: con motivo y sin pagos
```

| Atribución de la venta | Estimar | Acordar |
|---|---|---|
| Por revisar | Sí | No (`attribution_pending`) |
| De TE LO VENDO YO | Sí | Sí |
| Del propietario | No (`attribution_owner`) | No |

Una venta tiene, como máximo, una comisión vigente. Las anuladas quedan a la vista.

## 3. Cálculo

- Todo es decimal exacto (`numeric`). En la app los importes viajan como texto y se operan como enteros; nunca con coma flotante.
- La tasa va en puntos básicos y se guarda junto con la base usada.
- COP sin decimales y USD con dos, redondeando la mitad hacia arriba. **El redondeo es un supuesto técnico** (D-COM-05).
- El porcentaje queda en la moneda de la venta. No hay conversión.
- La base recalcula: el importe que muestra la pantalla es una vista previa.

Ejemplo: publicada en COP 300.000.000 y cerrada en COP 280.000.000 → 4% = COP 11.200.000.

## 4. Excepciones

Otro porcentaje, otra base, un monto fijo o un importe manual se admiten, con una **nota obligatoria**. Quedan identificadas porque no apuntan a ninguna condición (`terms_id` vacío). Siempre hay que indicar de dónde sale lo acordado: contrato, mensaje o conversación.

## 5. Pagos recibidos

- Solo sobre una comisión confirmada.
- Pueden ser parciales y nunca superan el total.
- Un error se revierte con un asiento opuesto. No se edita ni se borra.
- «Cobrada» y «Cobro parcial» se calculan; nadie los escribe.

## 6. Qué no se mezcla

El servicio profesional (COP 1.000.000 por máquina) es **otro ingreso**: no se descuenta de la comisión ni se registra acá. Tendrá sus propias tablas ([modelo del servicio](service-domain-model.md)).

## 7. Interruptor

`commissions` nace cerrado en la base. Cerrado, no se registra ni confirma ninguna comisión ni pago; las ya guardadas se siguen leyendo. Las ventas funcionan igual.
