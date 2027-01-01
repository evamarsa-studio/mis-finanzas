-- Guarda el maestro y, opcionalmente, el presupuesto de un solo ejercicio
-- en una transacción. Reutiliza las reglas de meses cerrados y ajustes manuales.
create or replace function public.guardar_partida_con_base(
 p_id uuid,p_partida jsonb,p_base jsonb default null
) returns uuid language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); partida_id uuid;
begin
 if u is null then raise exception 'Usuario no válido'; end if;
 if p_id is null then
  insert into public.partidas(id_usuario,nombre,tipo,grupo,id_subtipo,es_recibo_fijo,orden,activa)
  values(u,btrim(p_partida->>'nombre'),p_partida->>'tipo',p_partida->>'grupo',
    (p_partida->>'id_subtipo')::uuid,(p_partida->>'es_recibo_fijo')::boolean,
    (p_partida->>'orden')::integer,(p_partida->>'activa')::boolean)
  returning id into partida_id;
 else
  update public.partidas p set nombre=btrim(p_partida->>'nombre'),tipo=p_partida->>'tipo',grupo=p_partida->>'grupo',
   id_subtipo=(p_partida->>'id_subtipo')::uuid,es_recibo_fijo=(p_partida->>'es_recibo_fijo')::boolean,
   orden=(p_partida->>'orden')::integer,activa=(p_partida->>'activa')::boolean
  where p.id_usuario=u and p.id=p_id returning id into partida_id;
  if not found then raise exception 'Partida no disponible'; end if;
 end if;
 if p_base is not null and jsonb_typeof(p_base)<>'null' then
  perform public.guardar_presupuesto_base(
   (p_base->>'p_ejercicio')::smallint,partida_id,(p_base->>'p_importe_previsto')::numeric,
   array(select v::smallint from jsonb_array_elements_text(p_base->'p_meses') as t(v)),
   (p_base->>'p_activa')::boolean,(p_base->>'p_desde_mes')::smallint,
   (p_base->>'p_sobrescribir_manuales')::boolean);
 end if;
 return partida_id;
end $$;
revoke all on function public.guardar_partida_con_base(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.guardar_partida_con_base(uuid,jsonb,jsonb) to authenticated;
