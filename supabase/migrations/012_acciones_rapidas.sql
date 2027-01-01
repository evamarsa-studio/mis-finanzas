-- Registrar varios pagos/cobros en una única transacción y sin duplicarlos al reintentar.
create function public.registrar_movimientos_lote(p_mes date,p_movimientos jsonb)
returns integer language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); f record; n integer:=0;
begin
 if u is null or p_mes is null or extract(day from p_mes)<>1 or p_mes>current_date
 or p_movimientos is null or jsonb_typeof(p_movimientos)<>'array' then
  raise exception 'Mes o movimientos no válidos';
 end if;
 if jsonb_array_length(p_movimientos) not between 1 and 100 then raise exception 'Selecciona entre 1 y 100 movimientos'; end if;
 if not exists(select 1 from public.ejercicios where id_usuario=u and anio=extract(year from p_mes) and estado<>'cerrado' and date_trunc('month',fecha_inicio)::date<=p_mes)
 or exists(select 1 from public.cierres_mensuales where id_usuario=u and mes=p_mes) then raise exception 'El mes no está abierto'; end if;
 if (select count(distinct x.id) from jsonb_to_recordset(p_movimientos) x(id uuid))<>jsonb_array_length(p_movimientos) then raise exception 'Hay movimientos repetidos o sin identificador'; end if;
 for f in select * from jsonb_to_recordset(p_movimientos) x(id uuid,fecha date,tipo text,id_cuenta uuid,id_partida uuid,importe numeric) order by id
 loop
  if f.id is null or f.fecha is null or f.fecha<p_mes or f.fecha>=p_mes+interval '1 month' or f.fecha>current_date
   or f.tipo is null or f.tipo not in ('ingreso','gasto') or f.importe is null or f.importe='NaN'::numeric or f.importe<=0 or f.importe>9999999999.99 or round(f.importe,2)<>f.importe
   or not exists(select 1 from public.cuentas where id_usuario=u and id=f.id_cuenta and activa and fecha_apertura<=f.fecha)
   or not exists(select 1 from public.partidas where id_usuario=u and id=f.id_partida and tipo=f.tipo)
   or not public.partida_vigente_periodo(f.id_partida,p_mes,(p_mes+interval '1 month'-interval '1 day')::date)
  then raise exception 'Revisa la partida, el importe, la fecha o la cuenta de los movimientos seleccionados'; end if;
  insert into public.movimientos(id,id_usuario,fecha,tipo,id_cuenta,id_partida,importe,descripcion)
  values(f.id,u,f.fecha,f.tipo,f.id_cuenta,f.id_partida,f.importe,'')
  on conflict (id) do nothing;
  -- Un reintento con los mismos identificadores no vuelve a sumar el real.
  if not exists(select 1 from public.movimientos where id_usuario=u and id=f.id and fecha=f.fecha and tipo=f.tipo and id_cuenta=f.id_cuenta and id_partida=f.id_partida and importe=f.importe)
  then raise exception 'El lote ya contiene un movimiento diferente. Revisa Movimientos antes de reintentar'; end if;
  n:=n+1;
 end loop;
 return n;
end $$;

-- Reasignación de presupuesto: ambos importes se modifican o ninguno.
-- No crea un movimiento ni modifica el presupuesto base o los otros meses.
create function public.redistribuir_presupuesto_mensual(
 p_mes date,p_origen uuid,p_destino uuid,p_importe numeric,p_previsto_origen numeric,p_previsto_destino numeric)
returns void language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); a smallint; o numeric; d numeric; real_origen numeric; num integer;
begin
 if u is null or p_mes is null or extract(day from p_mes)<>1 or p_origen is null or p_destino is null or p_origen=p_destino
  or p_importe is null or p_importe='NaN'::numeric or p_importe<=0 or p_importe>9999999999.99 or round(p_importe,2)<>p_importe
  or p_previsto_origen is null or p_previsto_destino is null then raise exception 'Elige dos partidas diferentes y un importe válido'; end if;
 a:=extract(year from p_mes)::smallint;
 if not exists(select 1 from public.ejercicios where id_usuario=u and anio=a and estado<>'cerrado' and date_trunc('month',fecha_inicio)::date<=p_mes)
 or exists(select 1 from public.cierres_mensuales where id_usuario=u and mes=p_mes) then raise exception 'El mes no está abierto'; end if;
 if (select count(*) from public.partidas p join public.presupuesto_base b on b.id_usuario=p.id_usuario and b.id_partida=p.id and b.ejercicio=a
   where p.id_usuario=u and p.id in (p_origen,p_destino) and p.tipo='gasto' and b.activa and public.partida_vigente_periodo(p.id,p_mes,(p_mes+interval '1 month'-interval '1 day')::date))<>2
 then raise exception 'Selecciona dos partidas de gasto activas en este ejercicio'; end if;
 -- Bloquea en orden estable las dos filas para evitar updates parciales o perdidos.
 perform id from public.presupuesto_mensual where id_usuario=u and mes=p_mes and id_partida in (p_origen,p_destino) order by id_partida for update;
 get diagnostics num=row_count;
 if num<>2 then raise exception 'Las dos partidas necesitan presupuesto mensual'; end if;
 select importe_previsto into o from public.presupuesto_mensual where id_usuario=u and mes=p_mes and id_partida=p_origen;
 select importe_previsto into d from public.presupuesto_mensual where id_usuario=u and mes=p_mes and id_partida=p_destino;
 if o is distinct from p_previsto_origen or d is distinct from p_previsto_destino then raise exception 'El presupuesto ha cambiado. Cierra y vuelve a abrir para revisar los importes'; end if;
 select coalesce(sum(importe),0) into real_origen from public.movimientos where id_usuario=u and id_partida=p_origen and tipo='gasto' and fecha>=p_mes and fecha<p_mes+interval '1 month';
 if p_importe>greatest(0,o-real_origen) then raise exception 'No puedes mover más que el presupuesto que queda sin gastar'; end if;
 if d+p_importe>9999999999.99 then raise exception 'El presupuesto de destino supera el importe permitido'; end if;
 update public.presupuesto_mensual set importe_previsto=case when id_partida=p_origen then o-p_importe else d+p_importe end,origen='manual'
 where id_usuario=u and mes=p_mes and id_partida in (p_origen,p_destino);
 get diagnostics num=row_count;
 if num<>2 then raise exception 'No se pudieron actualizar las dos partidas'; end if;
end $$;
revoke all on function public.registrar_movimientos_lote(date,jsonb),public.redistribuir_presupuesto_mensual(date,uuid,uuid,numeric,numeric,numeric) from public,anon;
grant execute on function public.registrar_movimientos_lote(date,jsonb),public.redistribuir_presupuesto_mensual(date,uuid,uuid,numeric,numeric,numeric) to authenticated;
