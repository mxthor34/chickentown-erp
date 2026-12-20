-- Pre-print confirmation: staff choose a product, enter the lot code, and
-- finalize. The station sees the finalized row, prints one sample label, and
-- reports the result back through a station-only RPC.
-- Idempotent; run after the ERP core and customer-selection migrations.

create table if not exists public.print_setup (
  station_code   text primary key,
  product_id     uuid references public.products(id),
  lot_code       text not null default '',
  customer_id    uuid references public.customers(id),
  status         text not null default 'draft'
                   check (status in ('draft', 'finalized')),
  sample_status  text not null default 'none'
                   check (sample_status in ('none', 'pending', 'printed', 'failed')),
  sample_error   text not null default '',
  finalized_at   timestamptz,
  finalized_by   text not null default '',
  updated_at     timestamptz not null default now()
);

create index if not exists print_setup_status_idx on public.print_setup (status, sample_status);

alter table public.print_setup enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.print_setup to authenticated;

drop policy if exists "erp read print setup" on public.print_setup;
create policy "erp read print setup" on public.print_setup
  for select to authenticated
  using (public.can_read_cps() or public.is_cps_station());

drop policy if exists "erp write print setup" on public.print_setup;
create policy "erp write print setup" on public.print_setup
  for all to authenticated using (public.can_read_cps()) with check (public.can_read_cps());

-- Stations may only report the sample-print result, never change the selection.
create or replace function public.mark_print_setup_sample(
  p_station_code text,
  p_sample_status text,
  p_sample_error text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_cps_station() then
    raise exception 'STATION_NOT_AUTHORIZED';
  end if;
  if p_sample_status not in ('printed', 'failed') then
    raise exception 'INVALID_SAMPLE_STATUS';
  end if;
  update public.print_setup
     set sample_status = p_sample_status,
         sample_error = coalesce(p_sample_error, ''),
         updated_at = now()
   where station_code = p_station_code;
end;
$$;

revoke all on function public.mark_print_setup_sample(text, text, text)
  from public, anon, authenticated;
grant execute on function public.mark_print_setup_sample(text, text, text)
  to authenticated;
