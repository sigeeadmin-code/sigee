create table public.doc_espacios(
 institucion_id uuid primary key references instituciones(id), profile_id uuid unique not null references profiles(id),
 amie_referencia text, acepta_politica_at timestamptz not null default now(),
 gratis_hasta timestamptz not null default now()+interval '1 month', suspendido boolean not null default false,
 created_at timestamptz not null default now());
alter table doc_espacios enable row level security;
create policy doc_espacios_ver on doc_espacios for select using (profile_id=(select auth.uid()) or es_super_admin());

create function public.doc_registrar(p_nombres text,p_apellidos text,p_cedula text,p_acepta boolean,p_amie text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare u uuid:=auth.uid(); claims text:=current_setting('request.jwt.claims',true); i uuid; correo text:=auth.jwt()->>'email';
begin
 if u is null or coalesce(auth.jwt()->'app_metadata'->>'provider','')<>'google' then raise exception 'Ingresa con Google para registrarte.'; end if;
 if exists(select 1 from profiles where id=u) then raise exception 'Tu cuenta ya está registrada.'; end if;
 if not coalesce(p_acepta,false) then raise exception 'Debes aceptar la política de datos.'; end if;
 if coalesce(trim(p_nombres),'')='' or coalesce(trim(p_apellidos),'')='' or p_cedula!~'^\d{10}$' then raise exception 'Completa nombres, apellidos y cédula (10 dígitos).'; end if;
 perform set_config('request.jwt.claims','{}',true); -- la auditoría exige un perfil que aún no existe
 insert into instituciones(nombre,slug) values('Docente: '||trim(p_apellidos)||' '||trim(p_nombres),'doc-'||u) returning id into i;
 perform set_config('request.jwt.claims',claims,true);
 insert into profiles(id,institucion_id,rol,nombres,apellidos,cedula,email,activo) values(u,i,'docente',trim(p_nombres),trim(p_apellidos),p_cedula,correo,true);
 perform set_config('app.vinculo_autorizado','on',true);
 insert into docentes(institucion_id,profile_id,cedula,nombres,apellidos,email,activo) values(i,u,p_cedula,trim(p_nombres),trim(p_apellidos),correo,true);
 perform set_config('app.vinculo_autorizado','',true);
 insert into periodos_lectivos(institucion_id,nombre,fecha_inicio,fecha_fin,activo) values(i,'2026-2027','2026-05-04','2027-02-24',true);
 insert into doc_espacios(institucion_id,profile_id,amie_referencia) values(i,u,nullif(trim(p_amie),''));
 return i;
end $$;

create function public.doc_crear_curso(p_grado text,p_nivel text,p_paralelo text,p_materia text)
returns uuid language plpgsql security definer set search_path=public as $$
declare e doc_espacios; g uuid; p uuid; m uuid; d uuid; per uuid; c uuid;
begin
 select * into e from doc_espacios where profile_id=auth.uid();
 if e.institucion_id is null or e.suspendido or e.gratis_hasta<now() then raise exception 'Tu espacio no está activo.'; end if;
 select id into d from docentes where institucion_id=e.institucion_id and profile_id=auth.uid();
 select id into per from periodos_lectivos where institucion_id=e.institucion_id and activo limit 1;
 select id into g from grados where institucion_id=e.institucion_id and nombre=p_grado limit 1;
 if g is null then insert into grados(institucion_id,nombre,nivel) values(e.institucion_id,p_grado,p_nivel) returning id into g; end if;
 select id into p from paralelos where grado_id=g and nombre=upper(trim(p_paralelo));
 if p is null then insert into paralelos(grado_id,nombre,tutor_docente_id) values(g,upper(trim(p_paralelo)),d) returning id into p; end if;
 select id into m from materias where institucion_id=e.institucion_id and nombre=trim(p_materia) limit 1;
 if m is null then insert into materias(institucion_id,nombre,activo) values(e.institucion_id,trim(p_materia),true) returning id into m; end if;
 insert into docente_materia(docente_id,materia_id,paralelo_id,periodo_id) values(d,m,p,per)
   on conflict (docente_id,materia_id,paralelo_id,periodo_id) do update set materia_id=excluded.materia_id returning id into c;
 return c;
end $$;

create function public.doc_agregar_estudiantes(p_carga uuid,p_lista jsonb)
returns int language plpgsql security definer set search_path=public as $$
declare e doc_espacios; c record; x jsonb; s uuid; n int:=0;
begin
 select * into e from doc_espacios where profile_id=auth.uid();
 if e.institucion_id is null or e.suspendido or e.gratis_hasta<now() then raise exception 'Tu espacio no está activo.'; end if;
 select dm.paralelo_id,dm.periodo_id,pa.grado_id into c from docente_materia dm join paralelos pa on pa.id=dm.paralelo_id join grados g on g.id=pa.grado_id
   where dm.id=p_carga and g.institucion_id=e.institucion_id;
 if not found then raise exception 'Curso no válido.'; end if;
 for x in select * from jsonb_array_elements(p_lista) loop
  if coalesce(x->>'cedula','')!~'^\d{10}$' or coalesce(trim(x->>'apellidos'),'')='' or coalesce(trim(x->>'nombres'),'')='' then
    raise exception 'Fila no válida: % (cédula de 10 dígitos, apellidos y nombres)',x->>'cedula'; end if;
  insert into estudiantes(institucion_id,cedula,apellidos,nombres,activo) values(e.institucion_id,x->>'cedula',upper(trim(x->>'apellidos')),upper(trim(x->>'nombres')),true)
    on conflict (institucion_id,cedula) do update set activo=true returning id into s;
  insert into matriculas(estudiante_id,periodo_id,grado_id,paralelo_id,estado) values(s,c.periodo_id,c.grado_id,c.paralelo_id,'activa')
    on conflict (estudiante_id,periodo_id) do nothing;
  n:=n+1;
 end loop;
 return n;
end $$;

create function public.doc_bloquear_escritura() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if exists(select 1 from estudiantes s join doc_espacios e on e.institucion_id=s.institucion_id
   where s.id=(to_jsonb(new)->>'estudiante_id')::uuid and (e.suspendido or e.gratis_hasta<now()))
 then raise exception 'Tu mes gratuito terminó o el espacio está suspendido. Puedes consultar, no editar.'; end if;
 return new;
end $$;
do $$ declare t text; begin foreach t in array array['asistencia','calificaciones','calificaciones_aportes','calificaciones_mejoras'] loop
 execute format('create trigger trg_doc_bloqueo before insert or update on public.%I for each row execute function doc_bloquear_escritura()',t); end loop; end $$;

create function public.doc_panel() returns table(institucion_id uuid,nombres text,apellidos text,cedula text,email text,amie text,registro timestamptz,gratis_hasta timestamptz,suspendido boolean,ultimo_ingreso timestamptz)
language sql stable security definer set search_path=public as $$
 select e.institucion_id,p.nombres::text,p.apellidos::text,p.cedula::text,p.email::text,e.amie_referencia,e.created_at,e.gratis_hasta,e.suspendido,u.last_sign_in_at
 from doc_espacios e join profiles p on p.id=e.profile_id join auth.users u on u.id=p.id where es_super_admin() order by e.created_at desc $$;
create function public.doc_suspender(p_inst uuid,p_valor boolean) returns void language plpgsql security definer set search_path=public as $$
begin if not es_super_admin() then raise exception 'Sin permiso.'; end if; update doc_espacios set suspendido=p_valor where institucion_id=p_inst; end $$;
revoke execute on function doc_registrar(text,text,text,boolean,text),doc_crear_curso(text,text,text,text),doc_agregar_estudiantes(uuid,jsonb),doc_panel(),doc_suspender(uuid,boolean) from public,anon;
grant execute on function doc_registrar(text,text,text,boolean,text),doc_crear_curso(text,text,text,text),doc_agregar_estudiantes(uuid,jsonb),doc_panel(),doc_suspender(uuid,boolean) to authenticated;
create policy doc_ocultar_espacios on public.instituciones as restrictive for select using (slug is null or slug not like 'doc-%' or id=mi_institucion() or es_super_admin());
-- Panel admin (doc_resumen, doc_crear_manual, columna origen): ver migración modo_docente_admin en Supabase.
