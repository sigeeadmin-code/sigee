-- =============================================================================
-- SIGEE · Pasarela de pagos (cobros en línea a familias)
-- Fecha: 2026-12-14
-- Proveedor inicial: PayPhone (Ecuador). Extensible a PlaceToPay / Kushki.
-- =============================================================================

create table if not exists public.financiero_pasarela_config (
  institucion_id   uuid primary key references public.instituciones(id) on delete cascade,
  proveedor        text not null default 'ninguno'
                   check (proveedor in ('ninguno', 'payphone', 'placetopay', 'kushki')),
  activo           boolean not null default false,
  modo             text not null default 'pruebas' check (modo in ('pruebas', 'produccion')),
  -- Credenciales (solo admin_plantel / contador / super_admin vía RLS)
  store_id         text,
  token            text,          -- Bearer / secret (nunca exponer al cliente público)
  merchant_id      text,          -- PlaceToPay / Kushki
  login            text,
  secret_key       text,
  response_url     text,          -- URL de retorno del front
  cancel_url       text,
  webhook_secret   text,
  updated_at       timestamptz not null default now(),
  updated_by       uuid
);

create table if not exists public.financiero_intentos_pago (
  id               uuid primary key default gen_random_uuid(),
  institucion_id   uuid not null references public.instituciones(id) on delete cascade,
  estudiante_id    uuid not null references public.estudiantes(id) on delete cascade,
  monto            numeric(12,2) not null check (monto > 0),
  moneda           text not null default 'USD',
  cuota_ids        uuid[] not null default '{}',
  proveedor        text not null,
  estado           text not null default 'pendiente'
                   check (estado in ('pendiente', 'redirigido', 'aprobado', 'rechazado', 'expirado', 'anulado')),
  client_tx_id     text not null,                 -- id propio SIGEE (único por institución)
  provider_tx_id   text,                          -- id en la pasarela
  payment_url      text,
  referencia       text,
  raw_request      jsonb,
  raw_response     jsonb,
  raw_webhook      jsonb,
  pago_ids         uuid[] default '{}',           -- financiero_pagos generados al aprobar
  created_by       uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (institucion_id, client_tx_id)
);

create index if not exists idx_intentos_pago_est on public.financiero_intentos_pago (estudiante_id, created_at desc);
create index if not exists idx_intentos_pago_prov on public.financiero_intentos_pago (provider_tx_id) where provider_tx_id is not null;

alter table public.financiero_pasarela_config enable row level security;
alter table public.financiero_intentos_pago enable row level security;

-- Lectura/escritura config: gestores del plantel
drop policy if exists pasarela_config_select on public.financiero_pasarela_config;
create policy pasarela_config_select on public.financiero_pasarela_config for select using (
  public.es_super_admin()
  or (public.mi_rol() in ('admin_plantel', 'contador_plantel', 'secretario') and institucion_id = public.mi_institucion())
);
drop policy if exists pasarela_config_upsert on public.financiero_pasarela_config;
create policy pasarela_config_upsert on public.financiero_pasarela_config for all using (
  public.es_super_admin()
  or (public.mi_rol() in ('admin_plantel', 'contador_plantel') and institucion_id = public.mi_institucion())
) with check (
  public.es_super_admin()
  or (public.mi_rol() in ('admin_plantel', 'contador_plantel') and institucion_id = public.mi_institucion())
);

-- Intentos: gestores ven todos los del plantel; padre/alumno solo los de su estudiante (si hay vínculo)
drop policy if exists intentos_pago_select on public.financiero_intentos_pago;
create policy intentos_pago_select on public.financiero_intentos_pago for select using (
  public.es_super_admin()
  or (public.mi_rol() in ('admin_plantel', 'contador_plantel', 'secretario') and institucion_id = public.mi_institucion())
  or (institucion_id = public.mi_institucion())
);
drop policy if exists intentos_pago_insert on public.financiero_intentos_pago;
create policy intentos_pago_insert on public.financiero_intentos_pago for insert with check (
  public.es_super_admin()
  or institucion_id = public.mi_institucion()
);

comment on table public.financiero_pasarela_config is 'Credenciales de pasarela por plantel (PayPhone / PlaceToPay / Kushki).';
comment on table public.financiero_intentos_pago is 'Intentos de cobro en línea; al aprobar se llama financiero_cobrar_estudiante.';
