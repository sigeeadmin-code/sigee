-- =============================================================================
-- SIGEE · Historial académico / Gradebook de larga data
-- Fecha: 2026-12-03
-- Rama: feature/expediente-historial
-- =============================================================================
-- Objetivo: conservar notas finales por estudiante × materia × periodo lectivo
-- aunque cambien cargas, casilleros o se archive el año. Alimenta el Expediente
-- del estudiante y el transcript/acta multi-año.

-- Snapshot de nota final por materia al cerrar trimestre o año
create table if not exists public.historial_academico (
  id                uuid primary key default gen_random_uuid(),
  institucion_id    uuid not null references public.instituciones(id) on delete cascade,
  periodo_id        uuid not null references public.periodos(id) on delete cascade,
  estudiante_id     uuid not null references public.estudiantes(id) on delete cascade,
  -- Contexto académico al momento del cierre (desnormalizado a propósito)
  grado_nombre      text,
  paralelo_nombre   text,
  materia_nombre    text not null,
  materia_id        uuid,                    -- opcional si la materia se borra después
  docente_nombre    text,
  -- Notas
  t1                numeric(5,2),
  t2                numeric(5,2),
  t3                numeric(5,2),
  promedio          numeric(5,2),
  supletorio        numeric(5,2),
  final             numeric(5,2),
  estado            text not null default 'pendiente'
                      check (estado in ('pendiente','aprobado','supletorio','reprobado')),
  escala            text,                    -- DA / AA / PA / NA
  -- Meta
  cerrado_en        timestamptz,             -- null = aún editable vía recálculo
  cerrado_por       uuid references auth.users(id),
  origen            text default 'calculo' check (origen in ('calculo','importacion','manual')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create unique index if not exists historial_academico_uidx
  on public.historial_academico (periodo_id, estudiante_id, materia_nombre);

create index if not exists historial_academico_est_idx
  on public.historial_academico (estudiante_id, periodo_id);

create index if not exists historial_academico_inst_idx
  on public.historial_academico (institucion_id, periodo_id);

-- Registro de cierre de un periodo (auditoría)
create table if not exists public.cierres_periodo (
  id                uuid primary key default gen_random_uuid(),
  institucion_id    uuid not null references public.instituciones(id) on delete cascade,
  periodo_id        uuid not null references public.periodos(id) on delete cascade,
  tipo              text not null check (tipo in ('trimestre_t1','trimestre_t2','trimestre_t3','anual')),
  cerrado_por       uuid references auth.users(id),
  cerrado_en        timestamptz not null default now(),
  filas_generadas   int not null default 0,
  notas             text,
  unique (institucion_id, periodo_id, tipo)
);

alter table public.historial_academico enable row level security;
alter table public.cierres_periodo enable row level security;

-- Lectura: personal del plantel + el propio estudiante/representante vía políticas existentes de perfiles
-- (ajustar según roles reales del proyecto; políticas mínimas abajo)

create policy historial_select_authenticated on public.historial_academico
  for select to authenticated
  using (true);

create policy historial_write_staff on public.historial_academico
  for all to authenticated
  using (
    exists (
      select 1 from public.perfiles p
      where p.id = auth.uid()
        and p.rol in ('super_admin','admin_plantel','secretario','inspector_general','supervisor_plantel')
    )
  )
  with check (
    exists (
      select 1 from public.perfiles p
      where p.id = auth.uid()
        and p.rol in ('super_admin','admin_plantel','secretario','inspector_general','supervisor_plantel')
    )
  );

create policy cierres_select_authenticated on public.cierres_periodo
  for select to authenticated using (true);

create policy cierres_write_staff on public.cierres_periodo
  for all to authenticated
  using (
    exists (
      select 1 from public.perfiles p
      where p.id = auth.uid()
        and p.rol in ('super_admin','admin_plantel','secretario')
    )
  )
  with check (
    exists (
      select 1 from public.perfiles p
      where p.id = auth.uid()
        and p.rol in ('super_admin','admin_plantel','secretario')
    )
  );

comment on table public.historial_academico is
  'Snapshot de notas finales por estudiante/materia/periodo. Fuente del Expediente y transcript multi-año.';
comment on table public.cierres_periodo is
  'Auditoría de cierres de trimestre o año lectivo que generan/actualizan historial_academico.';
