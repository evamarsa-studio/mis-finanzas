-- nombre es la clave estable que conservan las partidas y las reglas de cálculo.
-- nombre_visible es el título editable que se presenta en la aplicación.
alter table public.grupos_partidas
 add column nombre_visible text
 check (nombre_visible is null or (length(btrim(nombre_visible)) between 1 and 80 and nombre_visible=btrim(nombre_visible)));
create unique index grupos_partidas_nombre_visible_unico
 on public.grupos_partidas(id_usuario,tipo,lower(coalesce(nombre_visible,nombre)));
grant update(nombre_visible) on public.grupos_partidas to authenticated;

-- El filtro usa los valores exactos, incluso para nombres con comas o comillas.
create function public.renombrar_grupo_partida(p_tipo text,p_grupo text,p_nombre text)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or p_nombre is null or length(btrim(p_nombre)) not between 1 and 80 then
  raise exception 'Introduce un nombre de grupo válido';
 end if;
 update public.grupos_partidas set nombre_visible=btrim(p_nombre)
 where id_usuario=auth.uid() and tipo=p_tipo and nombre=p_grupo;
 if not found then raise exception 'El grupo no existe'; end if;
end $$;
revoke all on function public.renombrar_grupo_partida(text,text,text) from public,anon;
grant execute on function public.renombrar_grupo_partida(text,text,text) to authenticated;
