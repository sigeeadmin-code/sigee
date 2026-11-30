-- =============================================================================
-- SIGEE · Notificaciones Push unificadas (Web Push + FCM)
-- Fecha: 2026-11-30
-- =============================================================================
-- Una sola tabla para suscripciones de navegador (Web Push) y tokens de app
-- nativa (FCM Android/iOS). El motor de envío decide el canal según plataforma.

create table if not exists public.push_subscriptions (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null references auth.users(id) on delete cascade,
  institucion_id  uuid references public.instituciones(id) on delete set null,
  plataforma      text not null check (plataforma in ('web', 'android', 'ios')),
  -- Web Push (VAPID)
  endpoint        text,
  p256dh          text,
  auth            text,
  -- FCM (app nativa)
  fcm_token       text,
  -- Meta del dispositivo
  user_agent      text,
  dispositivo     text,                    -- ej. "Chrome 120 · Windows", "Samsung A54"
  activo          boolean not null default true,
  ultimo_uso      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- Preferencias por tipo de aviso (jsonb flexible)
  preferencias    jsonb not null default '{
    "clases_sin_registro": true,
    "faltas_atrasos": true,
    "comunicados_importantes": true,
    "oficios_accion": true,
    "resumen_diario": false
  }'::jsonb
);

-- Un endpoint Web Push no se repite
create unique index if not exists push_web_endpoint_uidx
  on public.push_subscriptions (endpoint)
  where endpoint is not null and activo;

-- Un token FCM no se repite
create unique index if not exists push_fcm_token_uidx
  on public.push_subscriptions (fcm_token)
  where fcm_token is not null and activo;

create index if not exists push_usuario_activo_idx
  on public.push_subscriptions (usuario_id)
  where activo;

create index if not exists push_institucion_idx
  on public.push_subscriptions (institucion_id)
  where activo;

-- RLS
alter table public.push_subscriptions enable row level security;

-- El usuario solo ve y gestiona sus propias suscripciones
create policy push_select_own on public.push_subscriptions
  for select to authenticated
  using (usuario_id = auth.uid());

create policy push_insert_own on public.push_subscriptions
  for insert to authenticated
  with check (usuario_id = auth.uid());

create policy push_update_own on public.push_subscriptions
  for update to authenticated
  using (usuario_id = auth.uid())
  with check (usuario_id = auth.uid());

create policy push_delete_own on public.push_subscriptions
  for delete to authenticated
  using (usuario_id = auth.uid());

-- Super admin puede ver (diagnóstico)
create policy push_select_super on public.push_subscriptions
  for select to authenticated
  using (
    exists (
      select 1 from public.perfiles p
      where p.id = auth.uid() and p.rol = 'super_admin'
    )
  );

comment on table public.push_subscriptions is
  'Suscripciones push unificadas: Web Push (endpoint+keys) y FCM (fcm_token). Una fila por dispositivo.';
