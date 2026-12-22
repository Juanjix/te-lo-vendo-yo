# Captación de propietarios (RFC-006.1)

Migración `20261228100000_owner_prospects.sql`. Pantallas en `app/admin/(panel)/captacion`. Reglas en la base; la aplicación solo traduce.

## 1. Quién es quién

| Concepto | Dónde vive | Qué es |
|---|---|---|
| Prospecto | `owner_prospects` | Un propietario, persona o empresa, que puede contratar el servicio. **No tiene cuenta** |
| Contacto asociado | `prospect_contacts` | Otra persona del mismo prospecto (operador, socio). Se archiva, no se borra |
| Cliente | `owner_prospects.stage = 'contracted'` | Un prospecto con al menos una propuesta aceptada |
| Usuario autenticado | `auth.users`, `profiles` | Quien entra al portal o al panel. Un prospecto no lo es por defecto |
| Propietario de un activo | `assets.owner_id` | La cuenta dueña de un activo del inventario. No se vincula sola con un prospecto |
| Pedido de asesoría | `seller_requests` | Lo que alguien mandó desde el sitio. Al convertirse apunta a su prospecto (`prospect_id`) |

## 2. Etapas

```mermaid
stateDiagram-v2
  [*] --> new: alta manual o pedido del sitio
  new --> contacted: se anota que hablaron
  contacted --> interested: «Le interesa el servicio»
  interested --> contacted: vuelve atrás (sin propuesta abierta)
  contacted --> proposal_sent: se marca una propuesta como enviada
  interested --> proposal_sent
  proposal_sent --> interested: rechazada, vencida o retirada, sin otra enviada
  proposal_sent --> contracted: propuesta aceptada
  new --> lost
  contacted --> lost
  interested --> lost
  proposal_sent --> lost
  lost --> new: reabrir, con motivo, si nunca se habló
  lost --> contacted: reabrir, con motivo
```

- `move_prospect` solo hace `contacted ⇄ interested`. Cualquier otro salto da `TLV02`.
- `contracted` **solo** lo pone `accept_proposal`. Un cliente no se pierde (`prospect_contracted`).
- Perder cancela los seguimientos pendientes; un perdido acepta notas y nada más hasta reabrirse (`prospect_closed`).

## 3. Restricciones

| Regla | Cómo |
|---|---|
| Un teléfono, un prospecto abierto | Índice único parcial `owner_prospects_one_live_idx (phone_e164) where stage <> 'lost'` y bloqueo consultivo por teléfono (`private.lock_phone`) |
| Canal fijo | `source` no se modifica en ninguna función: atribución histórica |
| Base del contacto | Alta manual: `contact_basis` obligatorio. Del sitio: `from_request`. Check `from_request = (contact_basis is null)` |
| Coherencia de etapa | Checks: perdido ⇔ `closed_at` y `lost_reason`; contactado o más ⇒ `contacted_at`; cliente ⇒ `contracted_at` |
| No contactar | `do_not_contact` bloquea contactos y seguimientos (`do_not_contact`, TLV09); las notas siguen |
| Datos mínimos | Nombre, teléfono, canal y base. El resto es opcional y con largo máximo (`private.check_prospect_fields`) |

## 4. Conversión de un pedido del sitio

`convert_seller_request(id)`:

1. Bloquea el pedido; si ya tiene prospecto, devuelve ese (**idempotente**).
2. Si el teléfono tiene un prospecto abierto, **se suma** a ese y lo deja en el historial.
3. Si no, crea uno con canal `web`, la ciudad como ubicación, la descripción como nota, el tipo de máquina y la referencia del pedido. El pedido conserva su fecha, sus datos originales, su consentimiento y su versión.
4. Rechaza un pedido borrado a pedido de la persona (`request_erased`).

No hace falta `manual_contacts`: la persona autorizó el contacto en el formulario. Sí hace falta `owner_acquisition`.

## 5. Duplicados

Un teléfono no puede tener dos prospectos abiertos. Además, la ficha lista los que coinciden por teléfono (incluidos los perdidos) o por correo, como «Puede estar anotado dos veces». **No se unen solos**: unir dos historiales es una decisión de una persona y no tiene función todavía.

## 6. Agenda e historial

- `follow_ups` pertenece a una oportunidad **o** a un prospecto (`follow_ups_one_subject`). Las funciones de RFC-006 que completan, reprograman o cancelan se reemplazaron para aceptar los dos.
- `prospect_activities` solo crece (`private.activities_append_only`). Una edición de datos anota **qué clase** de dato cambió, no el valor anterior.
- Avisos: `prospect_follow_up_today` y `prospect_follow_up_overdue` en `team_notices`.

## 7. Permisos

- Lectura: política `*_staff_read` con `private.is_staff()` (segundo factor reciente) en `owner_prospects`, `prospect_contacts`, `prospect_activities`; vista `prospect_board` con `security_invoker`.
- Escritura: solo por funciones `SECURITY DEFINER` con `search_path = ''`, que llaman a `private.require_staff()` y `private.require_feature('owner_acquisition')`. Sin `insert`, `update` ni `delete` directos para nadie.
- `anon` y propietarios no leen nada de esto. Ninguna vista pública lo proyecta.
- `anonymize_person` borra también prospectos, contactos y sus seguimientos; se niega mientras haya un prospecto vivo de esa persona (un cliente tiene órdenes y cobros que conservar).

## 8. Funciones

`create_prospect`, `update_prospect`, `convert_seller_request`, `assign_prospect`, `add_prospect_contact`, `archive_prospect_contact`, `record_prospect_activity`, `move_prospect`, `close_prospect`, `reopen_prospect`, `schedule_prospect_follow_up`. Las que crean algo reciben una clave de operación: repetirla devuelve lo mismo; repetirla con otros datos da `key_reused`.
