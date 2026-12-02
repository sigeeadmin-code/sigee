-- =============================================================================
-- SIGEE · Notificaciones Push (Web Push; FCM queda previsto para la app nativa)
-- Revisión del 1 dic 2026 de la propuesta del 30 nov. Idempotente: se puede ejecutar más de una vez.
-- Cambios frente a la propuesta original:
--  · Usa public.profiles / es_super_admin() (la tabla «perfiles» NO existe y rompía el script).
--  · Una fila por dispositivo (endpoint único global). El registro se hace con una función (RPC) que
--    REASIGNA el dispositivo al usuario que inicia sesión: en un equipo compartido, el usuario anterior
--    deja de recibir sus avisos. Con la versión original el usuario anterior seguía recibiéndolos.
--  · Sin INSERT directo desde el navegador; la institución sale de la sesión, no de lo que envía el cliente.
--  · Restricciones de integridad (una suscripción web debe traer endpoint y claves).
--  · Columna auth_key (en vez de «auth») para no chocar con el esquema auth.
-- =============================================================================

create table if not exists public.push_subscriptions (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null references auth.users(id) on delete cascade,
  institucion_id  uuid references public.instituciones(id) on delete set null,
  plataforma      text not null check (plataforma in ('web', 'android', 'ios')),
  endpoint        text,
  p256dh          text,
  auth_key        text,
  fcm_token       text,
  user_agent      text,
  dispositivo     text,
  activo          boolean not null default true,
  ultimo_uso      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  preferencias    jsonb not null default '{"faltas_atrasos": true}'::jsonb,
  constraint push_web_completa check (plataforma <> 'web' or (endpoint is not null and p256dh is not null and auth_key is not null)),
  constraint push_nativa_completa check (plataforma = 'web' or fcm_token is not null)
);

create unique index if not exists push_endpoint_uidx on public.push_subscriptions (endpoint) where endpoint is not null;
create unique index if not exists push_fcm_uidx on public.push_subscriptions (fcm_token) where fcm_token is not null;
create index if not exists push_usuario_activo_idx on public.push_subscriptions (usuario_id) where activo;
create index if not exists push_institucion_idx on public.push_subscriptions (institucion_id) where activo;

alter table public.push_subscriptions enable row level security;

drop policy if exists push_select_own on public.push_subscriptions;
drop policy if exists push_insert_own on public.push_subscriptions;
drop policy if exists push_update_own on public.push_subscriptions;
drop policy if exists push_delete_own on public.push_subscriptions;
drop policy if exists push_select_super on public.push_subscriptions;

-- Cada usuario ve y gestiona SOLO sus dispositivos. No hay política de INSERT: se registra con registrar_push_web().
create policy push_select_own on public.push_subscriptions for select to authenticated using (usuario_id = (select auth.uid()));
create policy push_update_own on public.push_subscriptions for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy push_delete_own on public.push_subscriptions for delete to authenticated using (usuario_id = (select auth.uid()));
-- El envío lo hace el servidor con la service_role (ignora RLS). Los claves de los dispositivos no se exponen al Super Admin.

-- Registra (o reasigna) el dispositivo actual al usuario que tiene la sesión abierta.
create or replace function public.registrar_push_web(
  p_endpoint text, p_p256dh text, p_auth_key text, p_user_agent text default null, p_dispositivo text default null
) returns uuid
language plpgsql security definer set search_path = public as $fn$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión.'; end if;
  if coalesce(p_endpoint, '') !~ '^https://' or length(p_endpoint) > 2000 or coalesce(p_p256dh, '') = '' or coalesce(p_auth_key, '') = '' then
    raise exception 'Suscripción push inválida.';
  end if;
  insert into public.push_subscriptions (usuario_id, institucion_id, plataforma, endpoint, p256dh, auth_key, user_agent, dispositivo, activo, ultimo_uso, updated_at)
  values (v_uid, (select institucion_id from public.profiles where id = v_uid), 'web', p_endpoint, p_p256dh, p_auth_key,
          left(p_user_agent, 400), left(p_dispositivo, 120), true, now(), now())
  on conflict (endpoint) where endpoint is not null do update set
    usuario_id = excluded.usuario_id,
    institucion_id = excluded.institucion_id,
    p256dh = excluded.p256dh,
    auth_key = excluded.auth_key,
    user_agent = excluded.user_agent,
    dispositivo = excluded.dispositivo,
    activo = true,
    ultimo_uso = now(),
    updated_at = now(),
    -- si el dispositivo cambia de dueño, las preferencias del dueño anterior no se heredan
    preferencias = case when public.push_subscriptions.usuario_id = excluded.usuario_id
                        then public.push_subscriptions.preferencias else '{"faltas_atrasos": true}'::jsonb end
  returning id into v_id;
  return v_id;
end
$fn$;

-- Desactiva el dispositivo actual (se llama al cerrar sesión para que un equipo compartido no reciba avisos ajenos).
create or replace function public.desactivar_push_endpoint(p_endpoint text) returns void
language sql security definer set search_path = public as $fn$
  update public.push_subscriptions set activo = false, updated_at = now()
  where endpoint = p_endpoint and usuario_id = auth.uid();
$fn$;

revoke all on function public.registrar_push_web(text, text, text, text, text) from public, anon;
revoke all on function public.desactivar_push_endpoint(text) from public, anon;
grant execute on function public.registrar_push_web(text, text, text, text, text) to authenticated;
grant execute on function public.desactivar_push_endpoint(text) to authenticated;

comment on table public.push_subscriptions is 'Dispositivos con notificaciones push. Una fila por dispositivo (endpoint único). Se registra con registrar_push_web().';
