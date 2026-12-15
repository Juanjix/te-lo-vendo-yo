-- RFC-003 · Reference data (configuration as data).
-- PROVISIONAL: the machinery category list is pending founder confirmation (D4 /
-- D-DIS-*), and photo slots mirror the illustrative Smart Listing prototype
-- (src/domain/smart-listing/photo-slots.ts). Later changes ship as new migrations;
-- categories are deactivated, never deleted, once assets reference them.

insert into public.asset_categories (code, kind, label, sort_order) values
  ('excavadoras-orugas', 'machinery', 'Excavadoras sobre orugas', 10),
  ('miniexcavadoras', 'machinery', 'Miniexcavadoras', 20),
  ('retroexcavadoras', 'machinery', 'Retroexcavadoras', 30),
  ('cargadores-frontales', 'machinery', 'Cargadores frontales', 40),
  ('bulldozers', 'machinery', 'Bulldozers', 50),
  ('motoniveladoras', 'machinery', 'Motoniveladoras', 60),
  ('compactadores', 'machinery', 'Compactadores', 70),
  ('volquetas', 'machinery', 'Volquetas', 80),
  ('maquinaria-minera', 'machinery', 'Maquinaria minera', 90),
  ('equipos-construccion', 'machinery', 'Equipos de construcción', 100),
  ('carros', 'vehicle', 'Carros', 110),
  ('camionetas', 'vehicle', 'Camionetas', 120)
on conflict (code) do nothing;

insert into public.photo_slots (id, kind, title, required, sort_order, visibility) values
  ('vehicle.front-34', 'vehicle', 'Frente en diagonal', true, 1, 'public'),
  ('vehicle.left', 'vehicle', 'Lado izquierdo', true, 2, 'public'),
  ('vehicle.right', 'vehicle', 'Lado derecho', true, 3, 'public'),
  ('vehicle.rear-34', 'vehicle', 'Trasera en diagonal', true, 4, 'public'),
  ('vehicle.interior-front', 'vehicle', 'Interior delantero', true, 5, 'public'),
  ('vehicle.interior-rear', 'vehicle', 'Asientos traseros', false, 6, 'public'),
  ('vehicle.dashboard', 'vehicle', 'Tablero y kilometraje', true, 7, 'public'),
  ('vehicle.engine', 'vehicle', 'Motor', false, 8, 'public'),
  ('vehicle.defects', 'vehicle', 'Defectos visibles', false, 9, 'public'),
  ('machinery.overall-34', 'machinery', 'Vista general en diagonal', true, 1, 'public'),
  ('machinery.side', 'machinery', 'Perfil', true, 2, 'public'),
  ('machinery.rear', 'machinery', 'Trasera', true, 3, 'public'),
  ('machinery.cab', 'machinery', 'Cabina del operador', true, 4, 'public'),
  ('machinery.hour-meter', 'machinery', 'Horómetro', true, 5, 'public'),
  ('machinery.undercarriage', 'machinery', 'Tren de rodaje o llantas', true, 6, 'public'),
  ('machinery.hydraulics', 'machinery', 'Componentes hidráulicos', false, 7, 'public'),
  ('machinery.attachments', 'machinery', 'Implementos', false, 8, 'public'),
  ('machinery.defects', 'machinery', 'Defectos visibles', false, 9, 'public'),
  ('machinery.id-plate', 'machinery', 'Placa de identificación', false, 10, 'verification_only')
on conflict (id) do nothing;
