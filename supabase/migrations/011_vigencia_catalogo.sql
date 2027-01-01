-- Las fechas pertenecen al catálogo; los importes y meses, al presupuesto anual.
-- Las filas existentes quedan sin límite hasta que el usuario indique fechas.
alter table public.grupos_partidas add column fecha_inicio date, add column fecha_fin date,
 add constraint grupo_fechas_validas check(fecha_inicio is null or fecha_fin is null or fecha_fin>=fecha_inicio);
alter table public.subtipos_partidas add column fecha_inicio date, add column fecha_fin date,
 add constraint subtipo_fechas_validas check(fecha_inicio is null or fecha_fin is null or fecha_fin>=fecha_inicio);
alter table public.partidas add column fecha_inicio date, add column fecha_fin date,
 add constraint partida_fechas_validas check(fecha_inicio is null or fecha_fin is null or fecha_fin>=fecha_inicio);
grant update(fecha_inicio,fecha_fin) on public.grupos_partidas to authenticated;

create function public.periodo_vigente(p_inicio date,p_fin date,p_desde date,p_hasta date)
returns boolean language sql immutable security invoker set search_path='' as $$
 select (p_inicio is null or p_fin is null or p_inicio<=p_fin) and (p_inicio is null or p_inicio<=p_hasta) and (p_fin is null or p_fin>=p_desde)
$$;
create function public.partida_vigente_periodo(p_id uuid,p_desde date,p_hasta date)
returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce((select p.activa and (s.id is null or s.activa)
  and public.periodo_vigente(greatest(p.fecha_inicio,g.fecha_inicio,s.fecha_inicio),least(p.fecha_fin,g.fecha_fin,s.fecha_fin),p_desde,p_hasta)
  from public.partidas p join public.grupos_partidas g on g.id_usuario=p.id_usuario and g.tipo=p.tipo and g.nombre=p.grupo
  left join public.subtipos_partidas s on s.id_usuario=p.id_usuario and s.id=p.id_subtipo
  where p.id=p_id),false)
$$;

-- Un mes es aplicable si la vigencia coincide con al menos un día de ese mes.
-- El presupuesto manual explícito se conserva y no se modifica por el catálogo.
create function public.aplicar_vigencia_presupuesto()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.origen='base' and not public.partida_vigente_periodo(new.id_partida,new.mes,(new.mes+interval '1 month'-interval '1 day')::date) then
  new.importe_previsto:=0;
 end if;
 return new;
end $$;
create trigger aplicar_vigencia_presupuesto before insert or update of importe_previsto,origen,mes,id_partida
 on public.presupuesto_mensual for each row execute function public.aplicar_vigencia_presupuesto();

-- Una edición de fechas solo recalcula los meses de base que cambian de vigencia.
-- Se excluyen meses anteriores, cerrados, ajustes manuales y meses con real anotado.
create function public.sincronizar_vigencia_presupuestos()
returns trigger language plpgsql security invoker set search_path='' as $$
declare rec record; v_id uuid; v_tipo text; v_grupo text; v_inicio date; v_fin date;
 anterior boolean; actual boolean; inicio_mes date; fin_mes date; anterior_activa boolean:=true;
 anterior_subtipo uuid; anterior_tipo text; anterior_grupo text; anterior_g_inicio date; anterior_g_fin date;
 anterior_s_inicio date; anterior_s_fin date; anterior_s_activa boolean:=true;
begin
 v_inicio:=old.fecha_inicio; v_fin:=old.fecha_fin;
 if tg_table_name='grupos_partidas' then
  v_tipo:=new.tipo; v_grupo:=new.nombre;
 elsif tg_table_name='subtipos_partidas' then
  v_id:=new.id; anterior_activa:=old.activa;
 else
  v_id:=new.id; anterior_activa:=old.activa; anterior_tipo:=old.tipo;
  anterior_grupo:=old.grupo; anterior_subtipo:=old.id_subtipo;
  select fecha_inicio,fecha_fin into anterior_g_inicio,anterior_g_fin from public.grupos_partidas where id_usuario=new.id_usuario and tipo=anterior_tipo and nombre=anterior_grupo;
  if anterior_subtipo is not null then
   select fecha_inicio,fecha_fin,activa into anterior_s_inicio,anterior_s_fin,anterior_s_activa from public.subtipos_partidas where id_usuario=new.id_usuario and id=anterior_subtipo;
  end if;
 end if;
 for rec in
  select pm.id,pm.mes,pm.id_partida,b.importe_previsto,b.meses,b.activa,
   p.fecha_inicio p_inicio,p.fecha_fin p_fin,p.activa p_activa,g.fecha_inicio g_inicio,g.fecha_fin g_fin,
   s.fecha_inicio s_inicio,s.fecha_fin s_fin,coalesce(s.activa,true) s_activa
  from public.presupuesto_mensual pm
  join public.presupuesto_base b on b.id_usuario=pm.id_usuario and b.id_partida=pm.id_partida and b.ejercicio=pm.ejercicio
  join public.partidas p on p.id_usuario=pm.id_usuario and p.id=pm.id_partida
  join public.grupos_partidas g on g.id_usuario=p.id_usuario and g.tipo=p.tipo and g.nombre=p.grupo
  left join public.subtipos_partidas s on s.id_usuario=p.id_usuario and s.id=p.id_subtipo
  join public.ejercicios e on e.id_usuario=pm.id_usuario and e.anio=pm.ejercicio
  where pm.id_usuario=new.id_usuario and pm.origen='base' and e.estado<>'cerrado'
   and pm.mes>=date_trunc('month',current_date)::date
   and not exists(select 1 from public.cierres_mensuales c where c.id_usuario=pm.id_usuario and c.mes=pm.mes)
   and not exists(select 1 from public.movimientos m where m.id_usuario=pm.id_usuario and m.id_partida=pm.id_partida and m.fecha>=pm.mes and m.fecha<pm.mes+interval '1 month')
   and (case tg_table_name when 'grupos_partidas' then p.tipo=v_tipo and p.grupo=v_grupo when 'subtipos_partidas' then p.id_subtipo=v_id else p.id=v_id end)
 loop
  inicio_mes:=rec.mes; fin_mes:=(rec.mes+interval '1 month'-interval '1 day')::date;
  actual:=rec.p_activa and rec.s_activa and public.periodo_vigente(greatest(rec.p_inicio,rec.g_inicio,rec.s_inicio),least(rec.p_fin,rec.g_fin,rec.s_fin),inicio_mes,fin_mes);
  anterior:=case tg_table_name
   when 'grupos_partidas' then rec.p_activa and rec.s_activa and public.periodo_vigente(greatest(rec.p_inicio,v_inicio,rec.s_inicio),least(rec.p_fin,v_fin,rec.s_fin),inicio_mes,fin_mes)
   when 'subtipos_partidas' then rec.p_activa and anterior_activa and public.periodo_vigente(greatest(rec.p_inicio,rec.g_inicio,v_inicio),least(rec.p_fin,rec.g_fin,v_fin),inicio_mes,fin_mes)
   else anterior_activa and anterior_s_activa and public.periodo_vigente(greatest(v_inicio,anterior_g_inicio,anterior_s_inicio),least(v_fin,anterior_g_fin,anterior_s_fin),inicio_mes,fin_mes)
  end;
  if anterior=actual then continue; end if;
  update public.presupuesto_mensual set importe_previsto=
   case when actual and rec.activa and extract(month from rec.mes)::smallint=any(rec.meses) then rec.importe_previsto else 0 end
  where id=rec.id and id_usuario=new.id_usuario;
 end loop;
 return new;
end $$;
create trigger sincronizar_vigencia_grupo after update of fecha_inicio,fecha_fin on public.grupos_partidas
 for each row when (old.fecha_inicio is distinct from new.fecha_inicio or old.fecha_fin is distinct from new.fecha_fin)
 execute function public.sincronizar_vigencia_presupuestos();
create trigger sincronizar_vigencia_subgrupo after update of fecha_inicio,fecha_fin,activa on public.subtipos_partidas
 for each row when (old.fecha_inicio is distinct from new.fecha_inicio or old.fecha_fin is distinct from new.fecha_fin or old.activa is distinct from new.activa)
 execute function public.sincronizar_vigencia_presupuestos();
create trigger sincronizar_vigencia_partida after update of fecha_inicio,fecha_fin,activa,tipo,grupo,id_subtipo on public.partidas
 for each row when (old.fecha_inicio is distinct from new.fecha_inicio or old.fecha_fin is distinct from new.fecha_fin or old.activa is distinct from new.activa or old.tipo is distinct from new.tipo or old.grupo is distinct from new.grupo or old.id_subtipo is distinct from new.id_subtipo)
 execute function public.sincronizar_vigencia_presupuestos();

create function public.actualizar_grupo_partida(p_tipo text,p_grupo text,p_nombre text,p_inicio date,p_fin date)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or p_nombre is null or length(btrim(p_nombre)) not between 1 and 80 then
  raise exception 'Introduce un nombre de grupo válido';
 end if;
 update public.grupos_partidas set nombre_visible=btrim(p_nombre),fecha_inicio=p_inicio,fecha_fin=p_fin
 where id_usuario=auth.uid() and tipo=p_tipo and nombre=p_grupo;
 if not found then raise exception 'El grupo no existe'; end if;
end $$;

-- La estructura es común. Al duplicar el ejercicio se copian sus reglas anuales
-- y se añaden las partidas vigentes que faltaban, con importe cero editable.
create or replace function public.crear_ejercicio(p_anio smallint,p_copiar_desde smallint default null)
returns void language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or p_anio not between 2000 and 2200 then raise exception 'Ejercicio o usuario no válido'; end if;
 if exists(select 1 from public.ejercicios where id_usuario=u and anio=p_anio) then raise exception 'Ese ejercicio ya existe'; end if;
 if p_copiar_desde is not null then
  insert into public.ejercicios(id_usuario,anio,fecha_inicio,estado,saldo_minimo_pagos,objetivo_traspaso_mensual)
  select u,p_anio,make_date(p_anio,1,1),case when p_anio>extract(year from current_date) then 'futuro' else 'activo' end,e.saldo_minimo_pagos,e.objetivo_traspaso_mensual
  from public.ejercicios e where e.id_usuario=u and e.anio=p_copiar_desde;
  if not found then raise exception 'El ejercicio de origen no existe'; end if;
  insert into public.presupuesto_base(id_usuario,id_partida,ejercicio,importe_previsto,meses,activa)
  select u,id_partida,p_anio,importe_previsto,meses,activa from public.presupuesto_base where id_usuario=u and ejercicio=p_copiar_desde;
 else
  insert into public.ejercicios(id_usuario,anio,fecha_inicio,estado)
  values(u,p_anio,make_date(p_anio,1,1),case when p_anio>extract(year from current_date) then 'futuro' else 'activo' end);
 end if;
 insert into public.presupuesto_base(id_usuario,id_partida,ejercicio,importe_previsto,meses,activa)
 select u,p.id,p_anio,0,array[]::smallint[],true from public.partidas p
 where p.id_usuario=u and public.partida_vigente_periodo(p.id,make_date(p_anio,1,1),make_date(p_anio,12,31))
 on conflict (id_usuario,ejercicio,id_partida) do nothing;
 insert into public.presupuesto_mensual(id_usuario,id_partida,ejercicio,mes,importe_previsto,origen)
 select b.id_usuario,b.id_partida,p_anio,make_date(p_anio,m,1),
  case when b.activa and m::smallint=any(b.meses) then b.importe_previsto else 0 end,'base'
 from public.presupuesto_base b cross join generate_series(1,12) m where b.id_usuario=u and b.ejercicio=p_anio;
end $$;

-- El alta nueva exige un presupuesto base. Las ediciones del catálogo no lo alteran.
create or replace function public.guardar_partida_con_base(p_id uuid,p_partida jsonb,p_base jsonb default null)
returns uuid language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); partida_id uuid;
begin
 if u is null then raise exception 'Usuario no válido'; end if;
 if p_id is null then
  if p_base is null or jsonb_typeof(p_base)='null' then raise exception 'Configura el presupuesto base de la nueva partida'; end if;
  insert into public.partidas(id_usuario,nombre,tipo,grupo,id_subtipo,es_recibo_fijo,orden,activa,fecha_inicio,fecha_fin)
  values(u,btrim(p_partida->>'nombre'),p_partida->>'tipo',p_partida->>'grupo',(p_partida->>'id_subtipo')::uuid,
    (p_partida->>'es_recibo_fijo')::boolean,(p_partida->>'orden')::integer,(p_partida->>'activa')::boolean,
    (p_partida->>'fecha_inicio')::date,(p_partida->>'fecha_fin')::date) returning id into partida_id;
 else
  update public.partidas p set nombre=btrim(p_partida->>'nombre'),tipo=p_partida->>'tipo',grupo=p_partida->>'grupo',
   id_subtipo=(p_partida->>'id_subtipo')::uuid,es_recibo_fijo=(p_partida->>'es_recibo_fijo')::boolean,
   orden=(p_partida->>'orden')::integer,activa=(p_partida->>'activa')::boolean,
   fecha_inicio=case when p_partida?'fecha_inicio' then (p_partida->>'fecha_inicio')::date else p.fecha_inicio end,
   fecha_fin=case when p_partida?'fecha_fin' then (p_partida->>'fecha_fin')::date else p.fecha_fin end
  where p.id_usuario=u and p.id=p_id returning id into partida_id;
  if not found then raise exception 'Partida no disponible'; end if;
 end if;
 if p_base is not null and jsonb_typeof(p_base)<>'null' then
  perform public.guardar_presupuesto_base((p_base->>'p_ejercicio')::smallint,partida_id,(p_base->>'p_importe_previsto')::numeric,
   array(select v::smallint from jsonb_array_elements_text(p_base->'p_meses') as t(v)),
   (p_base->>'p_activa')::boolean,(p_base->>'p_desde_mes')::smallint,(p_base->>'p_sobrescribir_manuales')::boolean);
 end if;
 return partida_id;
end $$;

revoke all on function public.periodo_vigente(date,date,date,date),
 public.partida_vigente_periodo(uuid,date,date),public.actualizar_grupo_partida(text,text,text,date,date),
 public.aplicar_vigencia_presupuesto(),public.sincronizar_vigencia_presupuestos() from public,anon,authenticated;
grant execute on function public.periodo_vigente(date,date,date,date),
 public.partida_vigente_periodo(uuid,date,date),public.actualizar_grupo_partida(text,text,text,date,date) to authenticated;
