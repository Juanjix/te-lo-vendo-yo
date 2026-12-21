-- Métricas de RFC-005. Solo lectura. Se ejecutan en el SQL Editor. Incluyen todo lo registrado:
-- agregá un filtro por fecha para comparar períodos.

-- 1. Conversión y abandono por etapa
with por_activo as (
  select asset_id,
    bool_or(name = 'listing_started') as iniciada,
    bool_or(name = 'listing_submitted') as enviada,
    bool_or(name = 'listing_published') as publicada
  from public.product_events where asset_id is not null group by asset_id
)
select count(*) filter (where iniciada) as iniciadas,
  count(*) filter (where iniciada and enviada) as enviadas,
  count(*) filter (where iniciada and publicada) as publicadas
from por_activo;

-- 2. Hasta qué paso llegó cada publicación
select detail as paso, count(distinct asset_id) as publicaciones
from public.product_events where name = 'listing_step_completed'
group by detail order by 2 desc;

-- 3. Tiempo entre empezar y enviar (mediana)
select percentile_cont(0.5) within group (order by e.enviada - i.iniciada) as mediana
from (select asset_id, min(occurred_at) as iniciada from public.product_events
      where name = 'listing_started' group by asset_id) i
join (select asset_id, min(occurred_at) as enviada from public.product_events
      where name = 'listing_submitted' group by asset_id) e using (asset_id);

-- 4. Correcciones por publicación enviada
select round(count(c.id)::numeric / nullif(count(distinct r.asset_id), 0), 2) as correcciones_por_publicacion
from public.asset_revisions r
join public.assets a on a.id = r.asset_id and a.owner_id is not null
left join public.revision_corrections c on c.revision_id = r.id
where r.submitted_at is not null;

-- 5. Tiempo de moderación: del envío a la primera decisión posterior (mediana)
select percentile_cont(0.5) within group (order by d.decidida - s.occurred_at) as mediana
from public.product_events s
join lateral (select min(x.occurred_at) as decidida from public.product_events x
  where x.asset_id = s.asset_id and x.occurred_at > s.occurred_at
    and x.name in ('listing_approved', 'listing_changes_requested')) d on d.decidida is not null
where s.name = 'listing_submitted';

-- 6. Consultas por activo publicado
select round(count(l.id)::numeric / nullif(count(distinct p.asset_id), 0), 2) as consultas_por_publicado
from (select distinct asset_id from public.product_events where name = 'listing_published') p
left join public.leads l on l.asset_id = p.asset_id;
