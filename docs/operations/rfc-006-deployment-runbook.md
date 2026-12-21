# Runbook — Despliegue de RFC-006

**Para:** Juanjo. **Nada de esto se ejecutó** sobre infraestructura real. RFC-006 se construyó sobre RFC-005, así que **RFC-005 va primero**.

> **Orden obligatorio:** RFC-005 en Staging → RFC-006 en Staging → aceptación de Mariano → autorización → producción.

## 1. Antes de empezar

Pendientes que **no se dan por hechos**:

- [ ] Repositorio de GitHub en **privado**. Al 21 de diciembre es público.
- [ ] Proyecto de Staging creado y *Vercel Preview* apuntando a él ([guía](staging-setup.md)).
- [ ] RFC-005 desplegado y aceptado en Staging ([runbook](rfc-005-deployment-runbook.md)).
- [ ] Segundo factor activo en cada persona del equipo.
- [ ] Copia de seguridad de la base, fuera del repositorio.
- [ ] Comprobado que ningún activo quedó como vendido sin una venta (paso 2).

## 2. Activos ya vendidos

La versión anterior permitía marcar un activo como vendido sin registrar la venta. En *SQL Editor*, solo lee:

```sql
select reference_code, availability from public.assets where availability = 'sold';
```

Esos activos seguirán como vendidos y visibles, pero **no aparecerán en los reportes de ventas**. Anotalos: no hay que inventarles una venta.

## 3. Aplicar

Confirmá el destino con `cat supabase/.temp/project-ref`.

```bash
pnpm exec supabase migration list --remote
pnpm exec supabase db push --remote --skip-vault --dry-run   # exactamente ocho
pnpm exec supabase db push --remote --skip-vault
```

`20261224100000` · `20261224100100` · `20261224100200` · `20261224100300` · `20261224100400` · `20261226100000` · `20261226100100` · `20261227100000`

Si en el listado faltan también las de RFC-005, **detenete**: esas tienen un orden propio.

Nunca uses `--include-seed`, `--include-all`, `db reset --remote` ni `config push`.

Desplegá la aplicación enseguida. En el intervalo, el panel anterior sigue funcionando salvo «Marcar como vendido», que la base ya rechaza.

## 4. Verificar

Esperado: `0 | 0 | 0 | 400`.

```sql
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity) as tablas_sin_rls,
  (select count(*) from (values ('public.opportunities'), ('public.sales'), ('public.commissions'),
     ('public.commission_payments'), ('public.seller_requests'), ('public.sale_attributions')) t(x)
   where has_table_privilege('anon', x, 'SELECT, INSERT, UPDATE, DELETE')) as visibles_para_anonimos,
  (select count(*) from private.feature_switches
   where enabled and feature in ('manual_contacts', 'seller_requests', 'commissions')) as abiertas,
  (select rate_bp from public.commission_terms order by effective_from desc limit 1) as comision;
```

## 5. Interruptores

| Función | Qué la habilita | Staging | Producción |
|---|---|---|---|
| `commissions` | Confirmación escrita del 4% y su contrato | Abierto | Cerrado hasta tenerla |
| `manual_contacts` | Definir cómo se autoriza a contactar a alguien que no llenó un formulario (decisión 19) | Abierto | Cerrado |
| `seller_requests` | Texto legal, **más** `TLV_ENABLE_SELLER_REQUESTS=true` en Vercel | Abierto | Cerrado |

```sql
select private.set_feature('commissions', true, 'condición confirmada por … el …');
```

Con los tres cerrados se puede trabajar igual: consultas, oportunidades, ofertas, reservas y ventas.

## 6. Aceptación en Staging, con Mariano

Solo datos ficticios:

- [ ] Una consulta de la web se convierte en oportunidad, se agenda una llamada y aparece en la agenda.
- [ ] Se registra una oferta, se acepta, se reserva y se confirma la venta con un precio **distinto** del publicado.
- [ ] Se atribuye a TE LO VENDO YO y la comisión propuesta es el 4% del precio de cierre.
- [ ] «La vendió el propietario» deja la comisión en cero.
- [ ] Una máquina con interesados atendidos, vendida por su dueño, queda por revisar.
- [ ] Los reportes separan el valor vendido de la comisión.
- [ ] Todo lo anterior, también desde un teléfono real.
- [ ] Una cuenta sin segundo factor no ve nada de esto.

## 7. Volver atrás

| Problema | Qué hacer |
|---|---|
| Comisiones, asesorías o contactos a mano | `select private.set_feature('commissions', false, 'motivo');` Corta en el momento |
| Falla del panel | *Instant Rollback* en Vercel a RFC-005. Las tablas nuevas no lo molestan; no podrá marcar vendidos |
| Error en una migración | No editarla ni revertirla a mano: guardar el error y corregir con una nueva |

## 8. Cambiar el porcentaje

Solo desde la base, y solo con un acuerdo escrito:

```sql
select private.set_commission_terms(400, '2027-01-01', 'acuerdo del …');
```

Las comisiones ya registradas no cambian. **No edites la fila existente.**
