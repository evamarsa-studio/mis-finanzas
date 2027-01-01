-- Reorganización validada: nomenclatura castellana, cuentas múltiples y planes por ejercicio.
-- Preserva identificadores, datos reales y RLS de las tablas existentes.
drop function if exists public.close_month(date);

-- Cuentas bancarias: sin límite por tipo; identificación opcional enmascarada.
alter table public.accounts rename to cuentas;
alter table public.cuentas rename column user_id to id_usuario;
alter table public.cuentas rename column name to nombre;
alter table public.cuentas rename column kind to tipo;
alter table public.cuentas rename column opening_on to fecha_apertura;
alter table public.cuentas rename column opening_balance to saldo_inicial;
alter table public.cuentas drop constraint accounts_kind_check, drop constraint accounts_user_id_kind_key;
update public.cuentas set tipo=case tipo when 'payments' then 'pagos' when 'savings' then 'ahorro' else 'otra' end;
alter table public.cuentas add constraint cuentas_tipo_valido check (tipo in ('pagos','ahorro','otra')),
 add column identificador text check (identificador is null or identificador ~ '^\*[0-9]{4}$'),
 add column activa boolean not null default true;

-- Maestro de partidas; permite registrar gastos e ingresos con varias anotaciones.
alter table public.transactions drop constraint transactions_user_id_category_id_kind_fkey,
 drop constraint transactions_kind_check, drop constraint transactions_check;
alter table public.categories rename to partidas;
alter table public.partidas rename column user_id to id_usuario;
alter table public.partidas rename column name to nombre;
alter table public.partidas rename column kind to tipo;
alter table public.partidas rename column group_name to grupo;
alter table public.partidas rename column fixed_charge to es_recibo_fijo;
alter table public.partidas rename column sort_order to orden;
alter table public.partidas rename column active to activa;
alter table public.partidas drop constraint categories_kind_check, drop constraint categories_group_name_check;
update public.partidas set tipo=case tipo when 'income' then 'ingreso' else 'gasto' end;
alter table public.partidas add constraint partidas_tipo_valido check (tipo in ('ingreso','gasto')),
 add constraint partidas_grupo_valido check (length(grupo) between 1 and 80);

-- Ejercicios: una fila por usuario y año. Parámetros independientes en cada ejercicio.
alter table public.settings rename to ejercicios;
alter table public.ejercicios rename column user_id to id_usuario;
alter table public.ejercicios rename column start_on to fecha_inicio;
alter table public.ejercicios rename column minimum_cash to saldo_minimo_pagos;
alter table public.ejercicios rename column initial_saving_target to objetivo_traspaso_mensual;
alter table public.ejercicios rename column created_at to fecha_creacion;
alter table public.ejercicios add column anio smallint, add column estado text not null default 'activo';
update public.ejercicios set anio=extract(year from fecha_inicio)::smallint;
alter table public.ejercicios alter column anio set not null, drop constraint settings_pkey,
 add constraint ejercicios_pkey primary key (id_usuario,anio),
 add constraint ejercicios_anio_valido check (anio between 2000 and 2200 and extract(year from fecha_inicio)=anio),
 add constraint ejercicios_estado_valido check (estado in ('activo','futuro','cerrado'));

-- Plan base de cada año, con administración independiente de las partidas activas.
alter table public.budget_templates rename to presupuesto_base;
alter table public.presupuesto_base rename column user_id to id_usuario;
alter table public.presupuesto_base rename column category_id to id_partida;
alter table public.presupuesto_base rename column amount to importe_previsto;
alter table public.presupuesto_base rename column months to meses;
alter table public.presupuesto_base add column ejercicio smallint, add column activa boolean not null default true;
update public.presupuesto_base b set ejercicio=e.anio from public.ejercicios e where e.id_usuario=b.id_usuario;
alter table public.presupuesto_base alter column ejercicio set not null,
 drop constraint budget_templates_user_id_category_id_key,
 drop constraint budget_templates_user_id_category_id_fkey,
 add constraint presupuesto_base_ejercicio_partida_unica unique (id_usuario,ejercicio,id_partida),
 add constraint presupuesto_base_ejercicio_fk foreign key (id_usuario,ejercicio) references public.ejercicios(id_usuario,anio),
 add constraint presupuesto_base_partida_fk foreign key (id_usuario,id_partida) references public.partidas(id_usuario,id);

-- Plan mensual: filas explícitas, modificaciones manuales identificables, sin almacenar el real.
alter table public.monthly_budgets rename to presupuesto_mensual;
alter table public.presupuesto_mensual rename column user_id to id_usuario;
alter table public.presupuesto_mensual rename column category_id to id_partida;
alter table public.presupuesto_mensual rename column month_date to mes;
alter table public.presupuesto_mensual rename column amount to importe_previsto;
alter table public.presupuesto_mensual add column ejercicio smallint,
 add column origen text not null default 'manual';
update public.presupuesto_mensual set ejercicio=extract(year from mes)::smallint;
alter table public.presupuesto_mensual alter column ejercicio set not null,
 alter column origen set default 'base',
 drop constraint monthly_budgets_user_id_category_id_fkey,
 add constraint presupuesto_mensual_origen_valido check (origen in ('base','manual')),
 add constraint presupuesto_mensual_anio_mes_valido check (extract(year from mes)=ejercicio),
 add constraint presupuesto_mensual_base_fk foreign key (id_usuario,ejercicio,id_partida) references public.presupuesto_base(id_usuario,ejercicio,id_partida);
insert into public.presupuesto_mensual(id_usuario,id_partida,ejercicio,mes,importe_previsto,origen)
select b.id_usuario,b.id_partida,b.ejercicio,make_date(b.ejercicio,m,1),
 case when b.activa and m::smallint=any(b.meses) then b.importe_previsto else 0 end,'base'
from public.presupuesto_base b cross join generate_series(1,12) m
on conflict (id_usuario,id_partida,mes) do nothing;

-- Libro de movimientos: todos los tiques individuales, no se duplica el real.
alter table public.transactions rename to movimientos;
alter table public.movimientos rename column user_id to id_usuario;
alter table public.movimientos rename column occurred_on to fecha;
alter table public.movimientos rename column kind to tipo;
alter table public.movimientos rename column account_id to id_cuenta;
alter table public.movimientos rename column to_account_id to id_cuenta_destino;
alter table public.movimientos rename column category_id to id_partida;
alter table public.movimientos rename column amount to importe;
alter table public.movimientos rename column note to descripcion;
alter table public.movimientos rename column created_at to fecha_creacion;
update public.movimientos set tipo=case tipo when 'income' then 'ingreso' when 'expense' then 'gasto' else 'traspaso' end;
alter table public.movimientos add constraint movimientos_tipo_valido check (tipo in ('ingreso','gasto','traspaso')),
 add constraint movimientos_partida_tipo_fk foreign key (id_usuario,id_partida,tipo) references public.partidas(id_usuario,id,tipo),
 add constraint movimientos_estructura_valida check (
 (tipo='traspaso' and id_partida is null and id_cuenta_destino is not null and id_cuenta<>id_cuenta_destino and importe>0)
 or (tipo in ('ingreso','gasto') and id_partida is not null and id_cuenta_destino is null));

-- Cierres: sus cálculos y reglas de reapertura se validarán en la siguiente fase.
alter table public.monthly_closures rename to cierres_mensuales;
alter table public.cierres_mensuales rename column user_id to id_usuario;
alter table public.cierres_mensuales rename column month_date to mes;
alter table public.cierres_mensuales rename column closed_at to fecha_cierre;
alter table public.cierres_mensuales add column ejercicio smallint;
update public.cierres_mensuales set ejercicio=extract(year from mes)::smallint;
alter table public.cierres_mensuales alter column ejercicio set not null,
 add constraint cierres_mensuales_ejercicio_fk foreign key (id_usuario,ejercicio) references public.ejercicios(id_usuario,anio),
 add constraint cierres_mensuales_anio_mes_valido check(extract(year from mes)=ejercicio);

-- Identificadores técnicos legibles.
alter index public.monthly_budgets_user_month_idx rename to presupuesto_mensual_usuario_mes_idx;
alter index public.transactions_user_date_idx rename to movimientos_usuario_fecha_idx;
alter index public.transactions_user_category_idx rename to movimientos_usuario_partida_idx;
alter index public.transactions_user_account_idx rename to movimientos_usuario_cuenta_idx;
alter index public.transactions_user_to_account_idx rename to movimientos_usuario_destino_idx;
do $$ declare t text; begin
 foreach t in array array['cuentas','partidas','ejercicios','presupuesto_base','presupuesto_mensual','movimientos','cierres_mensuales'] loop
   execute format('alter policy own_rows on public.%I rename to solo_propietario',t);
 end loop;
end $$;
