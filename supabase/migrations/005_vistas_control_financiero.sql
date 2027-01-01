-- Consultas calculadas sobre el libro de movimientos. No almacenan saldos duplicados.
create view public.vista_saldos_cuentas with (security_invoker=true) as
select c.id_usuario,c.id,c.nombre,c.identificador,c.tipo,c.activa,c.fecha_apertura,c.saldo_inicial,
 case when c.fecha_apertura>current_date then 0::numeric else c.saldo_inicial+coalesce(m.total,0) end as saldo_actual
from public.cuentas c
left join lateral (
 select sum(case
  when v.tipo='ingreso' and v.id_cuenta=c.id then v.importe
  when v.tipo='gasto' and v.id_cuenta=c.id then -v.importe
  when v.tipo='traspaso' and v.id_cuenta_destino=c.id then v.importe
  when v.tipo='traspaso' and v.id_cuenta=c.id then -v.importe
  else 0 end) as total
 from public.movimientos v
 where v.id_usuario=c.id_usuario and (v.id_cuenta=c.id or v.id_cuenta_destino=c.id)
 and v.fecha>=c.fecha_apertura and v.fecha<=current_date
) m on true;

create view public.vista_control_mensual with (security_invoker=true) as
with reales as (
 select id_usuario,extract(year from fecha)::smallint as ejercicio,date_trunc('month',fecha)::date as mes,
        id_partida,sum(importe) as importe_real,count(*) as numero_movimientos
 from public.movimientos where tipo in ('ingreso','gasto')
 group by id_usuario,extract(year from fecha)::smallint,date_trunc('month',fecha)::date,id_partida
), claves as (
 select id_usuario,ejercicio,mes,id_partida from public.presupuesto_mensual
 union
 select id_usuario,ejercicio,mes,id_partida from reales
), datos as (
 select k.id_usuario,k.ejercicio,k.mes,k.id_partida,p.nombre as partida,p.grupo,p.tipo,p.es_recibo_fijo,p.orden,
 coalesce(b.activa,false) as activa_ejercicio,p.activa as activa_maestro,
 coalesce(pm.importe_previsto,0) as importe_previsto, coalesce(r.importe_real,0) as importe_real,
 coalesce(r.numero_movimientos,0) as numero_movimientos,
 coalesce(pm.origen,'sin_presupuesto') as origen,
 c.id is not null as cerrado
 from claves k
 join public.partidas p on p.id_usuario=k.id_usuario and p.id=k.id_partida
 left join public.presupuesto_base b on b.id_usuario=k.id_usuario and b.ejercicio=k.ejercicio and b.id_partida=k.id_partida
 left join public.presupuesto_mensual pm on pm.id_usuario=k.id_usuario and pm.ejercicio=k.ejercicio and pm.mes=k.mes and pm.id_partida=k.id_partida
 left join reales r on r.id_usuario=k.id_usuario and r.ejercicio=k.ejercicio and r.mes=k.mes and r.id_partida=k.id_partida
 left join public.cierres_mensuales c on c.id_usuario=k.id_usuario and c.mes=k.mes
)
select datos.*,
 case when tipo='ingreso' then importe_real-importe_previsto else importe_previsto-importe_real end as desviacion,
 case when cerrado or (es_recibo_fijo and numero_movimientos>0) then 0::numeric else greatest(0,importe_previsto-importe_real) end as pendiente_previsto
from datos;

create view public.vista_saldos_mensuales with (security_invoker=true) as
with meses as (
 select e.id_usuario,e.anio as ejercicio,make_date(e.anio,m,1) as mes,
        (make_date(e.anio,m,1)+interval '1 month')::date as siguiente
 from public.ejercicios e cross join generate_series(1,12) m
)
select m.id_usuario,m.ejercicio,m.mes,c.id as id_cuenta,c.nombre,c.identificador,c.tipo,
 case when c.fecha_apertura>=m.mes then
    case when c.fecha_apertura=m.mes then c.saldo_inicial else 0::numeric end
 else c.saldo_inicial+coalesce(v.anteriores,0) end as saldo_inicio,
 case when c.fecha_apertura>=m.siguiente then 0::numeric
 else c.saldo_inicial+coalesce(v.anteriores,0)+coalesce(v.del_mes,0) end as saldo_registrado,
 coalesce(v.del_mes,0) as variacion_real
from meses m join public.cuentas c on c.id_usuario=m.id_usuario
left join lateral (
 select sum(signo) filter (where fecha<m.mes) as anteriores,
 sum(signo) filter (where fecha>=m.mes and fecha<m.siguiente) as del_mes
 from (
  select x.fecha,case
   when x.tipo='ingreso' and x.id_cuenta=c.id then x.importe
   when x.tipo='gasto' and x.id_cuenta=c.id then -x.importe
   when x.tipo='traspaso' and x.id_cuenta_destino=c.id then x.importe
   when x.tipo='traspaso' and x.id_cuenta=c.id then -x.importe
   else 0 end as signo
  from public.movimientos x
  where x.id_usuario=m.id_usuario and (x.id_cuenta=c.id or x.id_cuenta_destino=c.id)
  and x.fecha>=c.fecha_apertura and x.fecha<m.siguiente
 ) v
) v on true;

create view public.vista_resumen_mensual with (security_invoker=true) as
with meses as (
 select e.id_usuario,e.anio as ejercicio,make_date(e.anio,m,1) as mes,e.saldo_minimo_pagos,e.objetivo_traspaso_mensual
 from public.ejercicios e cross join generate_series(1,12) m
), control as (
 select id_usuario,ejercicio,mes,
 sum(importe_previsto) filter (where tipo='ingreso') as ingresos_previstos,
 sum(importe_previsto) filter (where tipo='gasto') as gastos_previstos,
 sum(importe_real) filter (where tipo='ingreso') as ingresos_reales,
 sum(importe_real) filter (where tipo='gasto') as gastos_reales,
 sum(pendiente_previsto) filter (where tipo='gasto') as gastos_pendientes,
 sum(pendiente_previsto) filter (where tipo='ingreso') as ingresos_pendientes
 from public.vista_control_mensual group by id_usuario,ejercicio,mes
), saldos as (
 select id_usuario,ejercicio,mes,
 sum(saldo_registrado) filter (where tipo='pagos') as saldo_pagos,
 sum(saldo_registrado) filter (where tipo='ahorro') as saldo_ahorro,
 sum(variacion_real) filter (where tipo='ahorro') as ahorro_neto_real
 from public.vista_saldos_mensuales group by id_usuario,ejercicio,mes
)
select m.id_usuario,m.ejercicio,m.mes,c.id is not null as cerrado,
 coalesce(a.ingresos_previstos,0) as ingresos_previstos,coalesce(a.gastos_previstos,0) as gastos_previstos,
 coalesce(a.ingresos_reales,0) as ingresos_reales,coalesce(a.gastos_reales,0) as gastos_reales,
 coalesce(a.gastos_pendientes,0) as gastos_pendientes,coalesce(a.ingresos_pendientes,0) as ingresos_pendientes,
 coalesce(a.ingresos_previstos,0)-coalesce(a.gastos_previstos,0) as sobrante_previsto,
 coalesce(a.ingresos_reales,0)-coalesce(a.gastos_reales,0) as sobrante_real,
 coalesce(s.saldo_pagos,0) as saldo_pagos,coalesce(s.saldo_ahorro,0) as saldo_ahorro,
 coalesce(s.ahorro_neto_real,0) as ahorro_neto_real,
 m.saldo_minimo_pagos,m.objetivo_traspaso_mensual,
 coalesce(s.saldo_pagos,0)-coalesce(a.gastos_pendientes,0)-m.saldo_minimo_pagos as dinero_libre
from meses m
left join control a on a.id_usuario=m.id_usuario and a.ejercicio=m.ejercicio and a.mes=m.mes
left join saldos s on s.id_usuario=m.id_usuario and s.ejercicio=m.ejercicio and s.mes=m.mes
left join public.cierres_mensuales c on c.id_usuario=m.id_usuario and c.mes=m.mes;

revoke all on public.vista_saldos_cuentas,public.vista_control_mensual,public.vista_saldos_mensuales,public.vista_resumen_mensual from public,anon;
grant select on public.vista_saldos_cuentas,public.vista_control_mensual,public.vista_saldos_mensuales,public.vista_resumen_mensual to authenticated;
