-- Catálogo de clasificación: el tipo contable permanece fijo; los grupos y
-- subtipos son administrables por cada usuario. No se modifican movimientos.
create table public.grupos_partidas (
 id_usuario uuid not null default auth.uid() references auth.users(id) on delete cascade,
 tipo text not null check (tipo in ('ingreso','gasto')),
 nombre text not null check (length(btrim(nombre)) between 1 and 80 and nombre=btrim(nombre)),
 primary key(id_usuario,tipo,nombre)
);
insert into public.grupos_partidas(id_usuario,tipo,nombre)
 select distinct id_usuario,tipo,grupo from public.partidas;
create table public.subtipos_partidas (
 id uuid primary key default gen_random_uuid(),
 id_usuario uuid not null default auth.uid() references auth.users(id) on delete cascade,
 tipo text not null check (tipo in ('ingreso','gasto')),
 grupo text not null,
 nombre text not null check (length(btrim(nombre)) between 1 and 80 and nombre=btrim(nombre)),
 activa boolean not null default true,
 unique(id_usuario,tipo,grupo,nombre),
 unique(id_usuario,id,tipo,grupo),
 foreign key(id_usuario,tipo,grupo) references public.grupos_partidas(id_usuario,tipo,nombre)
);
alter table public.partidas add column id_subtipo uuid,
 add constraint partida_grupo_fk foreign key(id_usuario,tipo,grupo) references public.grupos_partidas(id_usuario,tipo,nombre),
 add constraint partida_subtipo_fk foreign key(id_usuario,id_subtipo,tipo,grupo) references public.subtipos_partidas(id_usuario,id,tipo,grupo);
create index partidas_subtipo_idx on public.partidas(id_usuario,id_subtipo) where id_subtipo is not null;
alter table public.grupos_partidas enable row level security;
alter table public.subtipos_partidas enable row level security;
revoke all on public.grupos_partidas,public.subtipos_partidas from public,anon,authenticated;
grant select,insert on public.grupos_partidas to authenticated;
grant select,insert,update on public.subtipos_partidas to authenticated;
create policy grupos_propios on public.grupos_partidas
 for all to authenticated using ((select auth.uid())=id_usuario) with check ((select auth.uid())=id_usuario);
create policy subtipos_propios on public.subtipos_partidas
 for all to authenticated using ((select auth.uid())=id_usuario) with check ((select auth.uid())=id_usuario);
