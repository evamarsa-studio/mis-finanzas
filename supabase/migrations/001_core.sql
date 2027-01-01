-- Core financial ledger. Amounts in EUR; dates use civil calendar dates.
create table public.settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  start_on date not null default current_date,
  minimum_cash numeric(12,2) not null default 0 check (minimum_cash >= 0),
  initial_saving_target numeric(12,2) not null default 0 check (initial_saving_target >= 0),
  created_at timestamptz not null default now()
);
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  kind text not null check (kind in ('payments','savings')),
  opening_on date not null,
  opening_balance numeric(12,2) not null,
  unique (user_id,id), unique (user_id, kind)
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 100),
  kind text not null check (kind in ('income','expense')),
  group_name text not null check (group_name in ('Fijos','Variables','Disfrute','Deuda','Ingresos','Extraordinarios')),
  fixed_charge boolean not null default false,
  sort_order integer not null default 0,
  active boolean not null default true,
  unique (user_id,id), unique (user_id,id,kind), unique (user_id,name,kind)
);
create table public.budget_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id uuid not null,
  amount numeric(12,2) not null check (amount >= 0),
  months smallint[] not null default array[]::smallint[] check (months <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]),
  unique (user_id,category_id),
  foreign key (user_id,category_id) references public.categories(user_id,id) on delete cascade
);
create table public.monthly_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id uuid not null,
  month_date date not null check (extract(day from month_date)=1),
  amount numeric(12,2) not null check (amount >= 0),
  unique (user_id, category_id, month_date),
  foreign key (user_id,category_id) references public.categories(user_id,id) on delete cascade
);
create index monthly_budgets_user_month_idx on public.monthly_budgets(user_id,month_date);
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  occurred_on date not null,
  kind text not null check (kind in ('income','expense','transfer')),
  account_id uuid not null,
  to_account_id uuid,
  category_id uuid,
  amount numeric(12,2) not null check (amount >= 0),
  note text not null default '' check (length(note)<=500),
  created_at timestamptz not null default now(),
  unique (user_id,id),
  foreign key (user_id,account_id) references public.accounts(user_id,id),
  foreign key (user_id,to_account_id) references public.accounts(user_id,id),
  foreign key (user_id,category_id,kind) references public.categories(user_id,id,kind),
  check (
    (kind='transfer' and category_id is null and to_account_id is not null and to_account_id<>account_id and amount>0)
    or (kind in ('income','expense') and category_id is not null and to_account_id is null)
  )
);
create index transactions_user_date_idx on public.transactions(user_id,occurred_on);
create index transactions_user_category_idx on public.transactions(user_id,category_id);
create index transactions_user_account_idx on public.transactions(user_id,account_id);
create index transactions_user_to_account_idx on public.transactions(user_id,to_account_id) where to_account_id is not null;
create table public.monthly_closures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month_date date not null check (extract(day from month_date)=1),
  closed_at timestamptz not null default now(),
  unique (user_id,month_date)
);
-- Explicit least-privilege Data API grants, with ownership-enforced RLS.
do $$
declare t text;
begin
  foreach t in array array['settings','accounts','categories','budget_templates','monthly_budgets','transactions','monthly_closures'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from anon, public',t);
    execute format('grant select,insert,update,delete on table public.%I to authenticated',t);
    execute format('create policy own_rows on public.%I for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id)',t);
  end loop;
end $$;
