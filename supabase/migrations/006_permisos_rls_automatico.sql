-- RLS automático: el disparador interno no necesita acceso a través de la API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
