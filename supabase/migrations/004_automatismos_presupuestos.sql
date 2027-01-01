-- Automatismos de administración de presupuestos; todos se ejecutan con RLS del usuario.
create or replace function public.crear_ejercicio(p_anio smallint, p_copiar_desde smallint default null)
returns void language plpgsql security invoker set search_path='' as $$
declare u uuid := auth.uid();
begin
 if u is null or p_anio not between 2000 and 2200 then raise exception 'Ejercicio o usuario no válido'; end if;
 if exists(select 1 from public.ejercicios where id_usuario=u and anio=p_anio) then raise exception 'Ese ejercicio ya existe'; end if;
 if p_copiar_desde is not null then
   insert into public.ejercicios(id_usuario,anio,fecha_inicio,estado,saldo_minimo_pagos,objetivo_traspaso_mensual)
   select u,p_anio,make_date(p_anio,1,1),
          case when p_anio>extract(year from current_date) then 'futuro' else 'activo' end,
          e.saldo_minimo_pagos,e.objetivo_traspaso_mensual
   from public.ejercicios e where e.id_usuario=u and e.anio=p_copiar_desde;
   if not found then raise exception 'El ejercicio de origen no existe'; end if;
   insert into public.presupuesto_base(id_usuario,id_partida,ejercicio,importe_previsto,meses,activa)
   select u,id_partida,p_anio,importe_previsto,meses,activa
   from public.presupuesto_base where id_usuario=u and ejercicio=p_copiar_desde;
   insert into public.presupuesto_mensual(id_usuario,id_partida,ejercicio,mes,importe_previsto,origen)
   select b.id_usuario,b.id_partida,p_anio,make_date(p_anio,m,1),
          case when b.activa and m::smallint=any(b.meses) then b.importe_previsto else 0 end,'base'
   from public.presupuesto_base b cross join generate_series(1,12) m
   where b.id_usuario=u and b.ejercicio=p_anio;
 else
   insert into public.ejercicios(id_usuario,anio,fecha_inicio,estado)
   values(u,p_anio,make_date(p_anio,1,1),case when p_anio>extract(year from current_date) then 'futuro' else 'activo' end);
 end if;
end $$;

create or replace function public.guardar_presupuesto_base(
 p_ejercicio smallint,p_id_partida uuid,p_importe_previsto numeric,p_meses smallint[],
 p_activa boolean default true,p_desde_mes smallint default 1,p_sobrescribir_manuales boolean default false)
returns void language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); meses_limpios smallint[];
begin
 if u is null or p_importe_previsto<0 or p_importe_previsto is null or p_activa is null
 or p_desde_mes not between 1 and 12 or p_desde_mes is null or p_meses is null
 or not (p_meses <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]) then
   raise exception 'Parámetros de presupuesto no válidos';
 end if;
 if not exists(select 1 from public.ejercicios where id_usuario=u and anio=p_ejercicio and estado<>'cerrado') then raise exception 'Ejercicio no disponible para modificar'; end if;
 if not exists(select 1 from public.partidas where id_usuario=u and id=p_id_partida) then raise exception 'La partida no existe'; end if;
 select coalesce(array_agg(distinct x order by x),array[]::smallint[]) into meses_limpios from unnest(p_meses) x;
 insert into public.presupuesto_base(id_usuario,id_partida,ejercicio,importe_previsto,meses,activa)
 values(u,p_id_partida,p_ejercicio,p_importe_previsto,meses_limpios,p_activa)
 on conflict (id_usuario,ejercicio,id_partida) do update
 set importe_previsto=excluded.importe_previsto,meses=excluded.meses,activa=excluded.activa;
 -- Para una partida nueva se crean todos los meses abiertos. Los meses previos al
 -- mes de aplicación nacen con cero; las filas previas existentes se conservan.
 insert into public.presupuesto_mensual(id_usuario,id_partida,ejercicio,mes,importe_previsto,origen)
 select u,p_id_partida,p_ejercicio,make_date(p_ejercicio,m,1),
 case when m>=p_desde_mes and p_activa and m::smallint=any(meses_limpios) then p_importe_previsto else 0 end,'base'
 from generate_series(1,12) m
 where not exists(select 1 from public.cierres_mensuales c where c.id_usuario=u and c.mes=make_date(p_ejercicio,m,1))
 on conflict (id_usuario,id_partida,mes) do update
 set importe_previsto=excluded.importe_previsto,origen='base'
 where extract(month from presupuesto_mensual.mes)>=p_desde_mes
   and (presupuesto_mensual.origen='base' or p_sobrescribir_manuales);
end $$;

create or replace function public.ajustar_presupuesto_mensual(p_ejercicio smallint,p_mes smallint,p_id_partida uuid,p_importe_previsto numeric)
returns void language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); f date;
begin
 if u is null or p_mes not between 1 and 12 or p_importe_previsto<0 or p_importe_previsto is null then raise exception 'Mes o importe no válido'; end if;
 f:=make_date(p_ejercicio,p_mes,1);
 if not exists(select 1 from public.ejercicios where id_usuario=u and anio=p_ejercicio and estado<>'cerrado') then raise exception 'Ejercicio no disponible para modificar'; end if;
 if exists(select 1 from public.cierres_mensuales where id_usuario=u and mes=f) then raise exception 'Reabre el mes antes de cambiarlo'; end if;
 if not exists(select 1 from public.presupuesto_base where id_usuario=u and ejercicio=p_ejercicio and id_partida=p_id_partida) then raise exception 'Añade la partida al presupuesto base del ejercicio'; end if;
 insert into public.presupuesto_mensual(id_usuario,id_partida,ejercicio,mes,importe_previsto,origen)
 values(u,p_id_partida,p_ejercicio,f,p_importe_previsto,'manual')
 on conflict(id_usuario,id_partida,mes) do update set importe_previsto=excluded.importe_previsto,origen='manual';
end $$;

create or replace function public.restaurar_presupuesto_mensual(p_ejercicio smallint,p_mes smallint,p_id_partida uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); f date; previsto numeric;
begin
 if u is null or p_mes not between 1 and 12 then raise exception 'Mes no válido'; end if;
 f:=make_date(p_ejercicio,p_mes,1);
 if not exists(select 1 from public.ejercicios where id_usuario=u and anio=p_ejercicio and estado<>'cerrado') then raise exception 'Ejercicio no disponible para modificar'; end if;
 if exists(select 1 from public.cierres_mensuales where id_usuario=u and mes=f) then raise exception 'Reabre el mes antes de cambiarlo'; end if;
 select case when b.activa and p_mes=any(b.meses) then b.importe_previsto else 0 end into previsto
 from public.presupuesto_base b where b.id_usuario=u and b.ejercicio=p_ejercicio and b.id_partida=p_id_partida;
 if not found then raise exception 'Partida sin presupuesto base'; end if;
 insert into public.presupuesto_mensual(id_usuario,id_partida,ejercicio,mes,importe_previsto,origen)
 values(u,p_id_partida,p_ejercicio,f,previsto,'base')
 on conflict(id_usuario,id_partida,mes) do update set importe_previsto=excluded.importe_previsto,origen='base';
end $$;

create or replace function public.cerrar_mes(p_ejercicio smallint,p_mes smallint)
returns void language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); f date;
begin
 if u is null or p_mes not between 1 and 12 then raise exception 'Mes no válido'; end if;
 f:=make_date(p_ejercicio,p_mes,1);
 if not exists(select 1 from public.ejercicios where id_usuario=u and anio=p_ejercicio) then raise exception 'El ejercicio no existe'; end if;
 insert into public.cierres_mensuales(id_usuario,ejercicio,mes) values(u,p_ejercicio,f)
 on conflict(id_usuario,mes) do nothing;
end $$;

create or replace function public.reabrir_mes(p_ejercicio smallint,p_mes smallint)
returns void language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); f date;
begin
 if u is null or p_mes not between 1 and 12 then raise exception 'Mes no válido'; end if;
 f:=make_date(p_ejercicio,p_mes,1);
 if not exists(select 1 from public.ejercicios where id_usuario=u and anio=p_ejercicio and estado<>'cerrado') then raise exception 'Reabre primero el ejercicio'; end if;
 delete from public.cierres_mensuales where id_usuario=u and mes=f;
end $$;

-- Protege incluso frente a ediciones directas en la API.
create or replace function public.proteger_mes_cerrado()
returns trigger language plpgsql security invoker set search_path='' as $$
declare fecha_anterior date; fecha_nueva date; usuario_anterior uuid; usuario_nuevo uuid;
begin
 if tg_table_name='movimientos' then
   if tg_op in ('UPDATE','DELETE') then fecha_anterior:=date_trunc('month',old.fecha)::date; usuario_anterior:=old.id_usuario; end if;
   if tg_op in ('INSERT','UPDATE') then fecha_nueva:=date_trunc('month',new.fecha)::date; usuario_nuevo:=new.id_usuario; end if;
 else
   if tg_op in ('UPDATE','DELETE') then fecha_anterior:=old.mes; usuario_anterior:=old.id_usuario; end if;
   if tg_op in ('INSERT','UPDATE') then fecha_nueva:=new.mes; usuario_nuevo:=new.id_usuario; end if;
 end if;
 if exists(select 1 from public.cierres_mensuales where (id_usuario=usuario_anterior and mes=fecha_anterior) or (id_usuario=usuario_nuevo and mes=fecha_nueva)) then
   raise exception 'Mes cerrado: reábrelo antes de modificar sus datos';
 end if;
 if exists(select 1 from public.ejercicios where estado='cerrado' and ((id_usuario=usuario_anterior and anio=extract(year from fecha_anterior)) or (id_usuario=usuario_nuevo and anio=extract(year from fecha_nueva)))) then
   raise exception 'Ejercicio cerrado: reábrelo antes de modificar sus datos';
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger proteger_movimientos_cerrados before insert or update or delete on public.movimientos for each row execute function public.proteger_mes_cerrado();
create trigger proteger_presupuesto_cerrado before insert or update or delete on public.presupuesto_mensual for each row execute function public.proteger_mes_cerrado();

revoke all on function public.crear_ejercicio(smallint,smallint),
 public.guardar_presupuesto_base(smallint,uuid,numeric,smallint[],boolean,smallint,boolean),
 public.ajustar_presupuesto_mensual(smallint,smallint,uuid,numeric),
 public.restaurar_presupuesto_mensual(smallint,smallint,uuid),
 public.cerrar_mes(smallint,smallint),public.reabrir_mes(smallint,smallint),
 public.proteger_mes_cerrado() from public,anon;
grant execute on function public.crear_ejercicio(smallint,smallint),
 public.guardar_presupuesto_base(smallint,uuid,numeric,smallint[],boolean,smallint,boolean),
 public.ajustar_presupuesto_mensual(smallint,smallint,uuid,numeric),
 public.restaurar_presupuesto_mensual(smallint,smallint,uuid),
 public.cerrar_mes(smallint,smallint),public.reabrir_mes(smallint,smallint) to authenticated;
