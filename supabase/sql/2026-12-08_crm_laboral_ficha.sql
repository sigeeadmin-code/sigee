-- =============================================================================
-- SIGEE · CRM Laboral B2 — Ficha del trabajador + funciones del plantel
-- Fecha: 2026-12-08
-- NO incluye aún cálculo de IESS / décimos (B4–B5). Solo base de perfil y cargos.
-- =============================================================================

create table if not exists public.cargos_plantel (
  id              uuid primary key default gen_random_uuid(),
  institucion_id  uuid not null references public.instituciones(id) on delete cascade,
  codigo          text not null,
  nombre          text not null,
  descripcion     text,
  es_docente      boolean not null default false,
  activo          boolean not null default true,
  created_at      timestamptz not null default now(),
  unique (institucion_id, codigo)
);

create table if not exists public.trabajadores (
  id                uuid primary key default gen_random_uuid(),
  institucion_id    uuid not null references public.instituciones(id) on delete cascade,
  user_id           uuid references auth.users(id) on delete set null,
  docente_id        uuid references public.docentes(id) on delete set null,
  cedula            text,
  nombres           text not null,
  apellidos         text not null,
  email             text,
  telefono          text,
  fecha_ingreso     date,
  fecha_salida      date,
  activo            boolean not null default true,
  tipo_vinculacion  text default 'contrato'
                      check (tipo_vinculacion in ('nombramiento','contrato','hora_clase','administrativo','otro')),
  regimen           text,
  banco             text,
  cuenta_bancaria   text,
  tipo_cuenta       text,
  notas             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists trabajadores_inst_idx on public.trabajadores (institucion_id) where activo;
create unique index if not exists trabajadores_cedula_inst_uidx
  on public.trabajadores (institucion_id, cedula) where cedula is not null and activo;

create table if not exists public.trabajador_cargos (
  id              uuid primary key default gen_random_uuid(),
  trabajador_id   uuid not null references public.trabajadores(id) on delete cascade,
  cargo_id        uuid not null references public.cargos_plantel(id) on delete cascade,
  principal       boolean not null default false,
  desde           date,
  hasta           date,
  unique (trabajador_id, cargo_id, desde)
);

create table if not exists public.contratos_laborales (
  id                uuid primary key default gen_random_uuid(),
  trabajador_id     uuid not null references public.trabajadores(id) on delete cascade,
  institucion_id    uuid not null references public.instituciones(id) on delete cascade,
  fecha_inicio      date not null,
  fecha_fin         date,
  sueldo_base       numeric(12,2),
  jornada           text,
  observaciones     text,
  activo            boolean not null default true,
  created_at        timestamptz not null default now()
);

create index if not exists contratos_trabajador_idx on public.contratos_laborales (trabajador_id) where activo;

alter table public.cargos_plantel enable row level security;
alter table public.trabajadores enable row level security;
alter table public.trabajador_cargos enable row level security;
alter table public.contratos_laborales enable row level security;

create policy cargos_plantel_select on public.cargos_plantel for select to authenticated using (true);
create policy trabajadores_select on public.trabajadores for select to authenticated using (true);
create policy trabajador_cargos_select on public.trabajador_cargos for select to authenticated using (true);
create policy contratos_select on public.contratos_laborales for select to authenticated using (true);

comment on table public.trabajadores is 'CRM Laboral B2: ficha del personal del plantel (base para nómina posterior).';
comment on table public.cargos_plantel is 'Catálogo de funciones del plantel.';
comment on table public.contratos_laborales is 'Condiciones contractuales base; roles de pago en fase posterior.';
