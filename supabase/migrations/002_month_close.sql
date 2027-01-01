-- Close a month and freeze its budget; calculations remain ledger-derived.
create or replace function public.close_month(p_month date) returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if auth.uid() is null or extract(day from p_month) <> 1 then
    raise exception 'Mes o usuario inválido';
  end if;
  insert into public.monthly_budgets (user_id,category_id,month_date,amount)
  select c.user_id,c.id,p_month,
    coalesce(m.amount,case when extract(month from p_month)::smallint = any(t.months) then t.amount else 0 end,0)
  from public.categories c
  left join public.budget_templates t on t.user_id=c.user_id and t.category_id=c.id
  left join public.monthly_budgets m on m.user_id=c.user_id and m.category_id=c.id and m.month_date=p_month
  where c.user_id=auth.uid() and c.active
  on conflict (user_id,category_id,month_date) do nothing;
  insert into public.monthly_closures (user_id,month_date) values (auth.uid(),p_month)
  on conflict (user_id,month_date) do nothing;
end;
$$;
revoke all on function public.close_month(date) from public, anon;
grant execute on function public.close_month(date) to authenticated;
