-- =============================================================================
-- SIGEE · CRM Familia B1 — seguimientos manuales
-- Fecha: 2026-12-07
-- =============================================================================
-- La cola de pendientes también usa asistencia + avisos_inasistencia (ya existen).
-- Esta tabla permite citaciones / seguimientos abiertos por inspector, tutor o secretaría.

create table if not exists public.crm_seguimientos (
  id              uuid primary key default gen_random_uuid(),
  institucion_id  uuid not null references public.instituciones(id) on delete cascade,
  estudiante_id   uuid not null references public.estudiantes(id) on delete cascade,
  titulo          text not null,
  notas           text,
  estado          text not null default 'abierto'
                    check (estado in ('abierto', 'en_curso', 'cerrado')),
  prioridad       text not null default 'media'
                    check (prioridad in ('alta', 'media', 'baja')),
  vencimiento     date,
  created_by      uuid references auth.users(id),
  created_at      timestamptz not null default now(),
  closed_at       timestamptz,
  updated_at      timestamptz not null default now()
);

create index if not exists crm_seg_inst_estado_idx
  on public.crm_seguimientos (institucion_id, estado);

create index if not exists crm_seg_estudiante_idx
  on public.crm_seguimientos (estudiante_id, created_at desc);

alter table public.crm_seguimientos enable row level security;

-- Lectura: usuarios autenticados del plantel (refinar con profiles.institucion_id si aplica)
create policy crm_seg_select on public.crm_seguimientos
  for select to authenticated using (true);

create policy crm_seg_insert on public.crm_seguimientos
  for insert to authenticated with check (true);

create policy crm_seg_update on public.crm_seguimientos
  for update to authenticated using (true) with check (true);

comment on table public.crm_seguimientos is
  'CRM Familia: seguimientos/citaciones manuales. Timeline también agrega avisos, justificaciones y oficios.';
