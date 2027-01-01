-- Previsiones particulares de traspasos. No generan movimientos ni cambian los saldos.
create table public.presupuesto_traspasos_mensual (
 id_usuario uuid not null default auth.uid(),
 ejercicio smallint not null,
 mes date not null check (extract(day from mes)=1 and extract(year from mes)=ejercicio),
 tipo text not null check (tipo in ('entrada','ahorro')),
 importe_previsto numeric(12,2) not null check (importe_previsto>=0 and importe_previsto<>'NaN'::numeric),
 primary key (id_usuario,mes,tipo),
 foreign key (id_usuario,ejercicio) references public.ejercicios(id_usuario,anio)
);
alter table public.presupuesto_traspasos_mensual enable row level security;
revoke all on public.presupuesto_traspasos_mensual from public,anon,authenticated;
grant select,insert,update,delete on public.presupuesto_traspasos_mensual to authenticated;
create policy presupuesto_traspasos_propios on public.presupuesto_traspasos_mensual
 for all to authenticated using ((select auth.uid())=id_usuario) with check ((select auth.uid())=id_usuario);
create trigger proteger_presupuesto_traspasos_cerrado before insert or update or delete
 on public.presupuesto_traspasos_mensual for each row execute function public.proteger_mes_cerrado();

create function public.ajustar_presupuesto_traspaso_mensual(p_mes date,p_tipo text,p_importe_previsto numeric)
returns void language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); a smallint:=extract(year from p_mes)::smallint;
begin
 if u is null or p_mes is null or extract(day from p_mes)<>1 or p_tipo is null or p_tipo not in ('entrada','ahorro')
 or (p_importe_previsto is not null and (p_importe_previsto<0 or p_importe_previsto>9999999999.99 or p_importe_previsto='NaN'::numeric)) then
  raise exception 'Mes, tipo o importe no válido';
 end if;
 if not exists(select 1 from public.ejercicios where id_usuario=u and anio=a and estado<>'cerrado') then raise exception 'Ejercicio no disponible para modificar'; end if;
 if exists(select 1 from public.cierres_mensuales where id_usuario=u and mes=p_mes) then raise exception 'Reabre el mes antes de cambiarlo'; end if;
 if p_importe_previsto is null then
  delete from public.presupuesto_traspasos_mensual where id_usuario=u and mes=p_mes and tipo=p_tipo;
 else
  insert into public.presupuesto_traspasos_mensual(id_usuario,ejercicio,mes,tipo,importe_previsto)
  values(u,a,p_mes,p_tipo,p_importe_previsto)
  on conflict(id_usuario,mes,tipo) do update set importe_previsto=excluded.importe_previsto;
 end if;
end $$;
revoke all on function public.ajustar_presupuesto_traspaso_mensual(date,text,numeric) from public,anon;
grant execute on function public.ajustar_presupuesto_traspaso_mensual(date,text,numeric) to authenticated;
