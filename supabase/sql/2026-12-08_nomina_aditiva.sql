-- =============================================================================
-- SIGEE · Nómina electrónica N1 — migración ADITIVA
-- Fecha: 2026-12-08
-- =============================================================================
-- REGLAS:
--  · NO crea ni altera public.docentes (tabla académica ya existente).
--  · Se apoya en trabajadores + contratos_laborales (CRM Laboral B2).
--  · Valores IESS/SBU 2026 son SEMILLA editable; no hardcode eterno en app.
--  · No conecta portales IESS/SRI; solo datos para rol, export y asientos.
-- =============================================================================

-- 1. Parámetros anuales (semilla Ecuador 2026)
create table if not exists public.parametros_anuales (
  anio                 int primary key,
  sbu                  numeric(12,2) not null default 482.00,
  pct_iess_personal    numeric(8,6)  not null default 0.094500,
  pct_iess_patronal    numeric(8,6)  not null default 0.111500,
  pct_fondo_reserva    numeric(8,6)  not null default 0.083333,
  updated_at           timestamptz   not null default now()
);

insert into public.parametros_anuales (anio, sbu)
values (2026, 482.00)
on conflict (anio) do nothing;

-- 2. Modelos de contratación / fórmula base
create table if not exists public.modelos_contratacion (
  id                   uuid primary key default gen_random_uuid(),
  codigo               text unique not null,
  nombre               text not null,
  tipo_pago            text not null check (tipo_pago in ('dependencia', 'servicios')),
  formula_base         text not null,
  aplica_iess          boolean not null default true,
  aplica_beneficios    boolean not null default true,
  cuenta_gasto_codigo  text not null default '510101',
  activo               boolean not null default true
);

insert into public.modelos_contratacion
  (codigo, nombre, tipo_pago, formula_base, aplica_iess, aplica_beneficios, cuenta_gasto_codigo)
values
  ('FIJO', 'Docente / personal tiempo completo', 'dependencia',
   '(sueldo_base / 30) * dias_trabajados', true, true, '510101'),
  ('HORA_CATEDRA', 'Hora cátedra', 'dependencia',
   'horas_dictadas * valor_hora', true, true, '510102'),
  ('HONORARIOS', 'Servicios profesionales', 'servicios',
   'horas_dictadas * valor_hora', false, false, '510103')
on conflict (codigo) do nothing;

-- 3. Extender contratos B2 (sin recrear persona)
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'contratos_laborales'
  ) then
    alter table public.contratos_laborales
      add column if not exists modelo_id uuid references public.modelos_contratacion(id),
      add column if not exists valor_hora numeric(12,2),
      add column if not exists horas_mensuales numeric(10,2);
  end if;
end $$;

-- 4. Periodos de nómina por plantel
create table if not exists public.periodos_nomina (
  id               uuid primary key default gen_random_uuid(),
  institucion_id   uuid not null references public.instituciones(id) on delete cascade,
  periodo          text not null, -- 'YYYY-MM'
  anio             int  not null,
  mes              int  not null check (mes between 1 and 12),
  estado           text not null default 'abierto'
                     check (estado in ('abierto', 'cerrado')),
  cerrado_at       timestamptz,
  cerrado_por      uuid references auth.users(id),
  created_at       timestamptz not null default now(),
  unique (institucion_id, periodo)
);

create index if not exists periodos_nomina_inst_idx
  on public.periodos_nomina (institucion_id, periodo);

-- 5. Novedades del periodo (por trabajador, no por tabla docentes)
create table if not exists public.novedades_nomina (
  id                      uuid primary key default gen_random_uuid(),
  institucion_id          uuid not null references public.instituciones(id) on delete cascade,
  trabajador_id           uuid not null references public.trabajadores(id) on delete cascade,
  periodo                 text not null,
  dias_trabajados         numeric(6,2)  not null default 30,
  horas_dictadas          numeric(10,2) not null default 0,
  horas_suplementarias    numeric(10,2) not null default 0,
  horas_extraordinarias   numeric(10,2) not null default 0,
  bonos                   numeric(12,2) not null default 0,
  anticipos               numeric(12,2) not null default 0,
  prestamos_iess          numeric(12,2) not null default 0,
  retencion_ir            numeric(12,2) not null default 0,
  otros_descuentos        numeric(12,2) not null default 0,
  estado                  text not null default 'borrador'
                            check (estado in ('borrador', 'aprobado')),
  created_at              timestamptz not null default now(),
  unique (trabajador_id, periodo)
);

create index if not exists novedades_nomina_inst_periodo_idx
  on public.novedades_nomina (institucion_id, periodo);

-- 6. Roles de pago liquidados
create table if not exists public.roles_pago (
  id                      uuid primary key default gen_random_uuid(),
  institucion_id          uuid not null references public.instituciones(id) on delete cascade,
  trabajador_id           uuid not null references public.trabajadores(id) on delete cascade,
  periodo                 text not null,
  modelo_codigo           text,
  ingresos_gravables      numeric(12,2) not null default 0,
  ingresos_no_gravables   numeric(12,2) not null default 0,
  aporte_iess_personal    numeric(12,2) not null default 0,
  aporte_iess_patronal    numeric(12,2) not null default 0,
  decimo_tercero          numeric(12,2) not null default 0,
  decimo_cuarto           numeric(12,2) not null default 0,
  fondo_reserva           numeric(12,2) not null default 0,
  total_descuentos        numeric(12,2) not null default 0,
  total_egresos_patronales numeric(12,2) not null default 0,
  liquido_a_pagar         numeric(12,2) not null default 0,
  detalle_json            jsonb,
  estado_pago             text not null default 'pendiente'
                            check (estado_pago in ('pendiente', 'pagado')),
  fecha_pago              date,
  created_at              timestamptz not null default now(),
  unique (trabajador_id, periodo)
);

create index if not exists roles_pago_inst_periodo_idx
  on public.roles_pago (institucion_id, periodo);

-- 7. Asientos contables internos (export / cuadre; no es contabilidad formal SRI)
create table if not exists public.asientos_contables (
  id               uuid primary key default gen_random_uuid(),
  institucion_id   uuid not null references public.instituciones(id) on delete cascade,
  periodo          text not null,
  glosa            text not null,
  fecha_asiento    date not null default current_date,
  total_debe       numeric(14,2) not null default 0,
  total_haber      numeric(14,2) not null default 0,
  cuadrado         boolean not null default false,
  estado           text not null default 'borrador'
                     check (estado in ('borrador', 'cuadrado', 'contabilizado')),
  created_at       timestamptz not null default now()
);

create table if not exists public.asientos_detalle (
  id               uuid primary key default gen_random_uuid(),
  asiento_id       uuid not null references public.asientos_contables(id) on delete cascade,
  cuenta_codigo    text not null,
  cuenta_nombre    text not null,
  debe             numeric(12,2) not null default 0,
  haber            numeric(12,2) not null default 0,
  check (debe >= 0 and haber >= 0)
);

create index if not exists asientos_inst_periodo_idx
  on public.asientos_contables (institucion_id, periodo);

-- RLS básico (endurecer con mi_institucion / mi_rol en el mismo paso que CRM)
alter table public.parametros_anuales enable row level security;
alter table public.modelos_contratacion enable row level security;
alter table public.periodos_nomina enable row level security;
alter table public.novedades_nomina enable row level security;
alter table public.roles_pago enable row level security;
alter table public.asientos_contables enable row level security;
alter table public.asientos_detalle enable row level security;

drop policy if exists parametros_anuales_select on public.parametros_anuales;
create policy parametros_anuales_select on public.parametros_anuales
  for select to authenticated using (true);

drop policy if exists modelos_contratacion_select on public.modelos_contratacion;
create policy modelos_contratacion_select on public.modelos_contratacion
  for select to authenticated using (true);

-- Políticas abiertas temporales por institución: Claude debe alinear con crm_puede_gestionar / mi_institucion
drop policy if exists periodos_nomina_all on public.periodos_nomina;
create policy periodos_nomina_all on public.periodos_nomina
  for all to authenticated using (true) with check (true);

drop policy if exists novedades_nomina_all on public.novedades_nomina;
create policy novedades_nomina_all on public.novedades_nomina
  for all to authenticated using (true) with check (true);

drop policy if exists roles_pago_all on public.roles_pago;
create policy roles_pago_all on public.roles_pago
  for all to authenticated using (true) with check (true);

drop policy if exists asientos_contables_all on public.asientos_contables;
create policy asientos_contables_all on public.asientos_contables
  for all to authenticated using (true) with check (true);

drop policy if exists asientos_detalle_all on public.asientos_detalle;
create policy asientos_detalle_all on public.asientos_detalle
  for all to authenticated using (true) with check (true);

comment on table public.parametros_anuales is 'Nómina: SBU e IESS por año (editable; no hardcode en app).';
comment on table public.modelos_contratacion is 'Nómina: FIJO / HORA_CATEDRA / HONORARIOS y fórmula base.';
comment on table public.novedades_nomina is 'Nómina: novedades del mes por trabajador (B2).';
comment on table public.roles_pago is 'Nómina: rol liquidado; snapshot del cálculo.';
comment on table public.asientos_contables is 'Nómina: asiento interno; solo guardar si cuadrado.';
