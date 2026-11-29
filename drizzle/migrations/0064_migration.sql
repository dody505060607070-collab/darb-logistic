create table if not exists public.petro_settings (id int primary key default 1 check (id = 1), token text, expires_at timestamptz, updated_at timestamptz default now(), updated_by text);
insert into public.petro_settings (id) values (1) on conflict do nothing;
create table if not exists public.petro_sync_runs (id bigserial primary key, started_at timestamptz default now(), finished_at timestamptz, ok boolean, details jsonb);
create table if not exists public.petro_balances (id bigserial primary key, captured_at timestamptz default now(), total_balance numeric, wallet_balance numeric, petrol_balance numeric, washing_balance numeric, service_balance numeric, active_drivers int, active_branches int, raw jsonb);
create index if not exists petro_balances_captured on public.petro_balances (captured_at desc);
create table if not exists public.petro_branches (id bigint primary key, title text, city text, active boolean, petrol_balance numeric, washing_balance numeric, services_balance numeric, vehicles_count int, max_vehicles_num int, raw jsonb, synced_at timestamptz default now());
create table if not exists public.petro_vehicles (id bigint primary key, plate_key text, plate_ar text, plate_en text, branch text, brand text, car_type text, fuel_type text, odometer bigint, consumption_rate numeric, status int, is_blocked boolean, has_nfc boolean, license_expiry text, insurance_expiry text, raw jsonb, synced_at timestamptz default now());
create index if not exists petro_vehicles_plate_key on public.petro_vehicles (plate_key);
create table if not exists public.petro_drivers (id bigint primary key, name text, code text, username text, mobile text, active boolean, branch text, vehicle_ids bigint[], raw jsonb, synced_at timestamptz default now());
create table if not exists public.petro_fuel_bills (id bigint primary key, billed_at timestamptz, vehicle_id bigint, plate_ar text, branch text, driver_id bigint, driver_name text, fuel_type text, fuel_price numeric, liters numeric, cost numeric, cost_inc_vat numeric, service_fee numeric, odometer bigint, station text, station_branch text, lat double precision, lng double precision, odometer_image text, raw jsonb, synced_at timestamptz default now());
create index if not exists petro_fuel_bills_vehicle on public.petro_fuel_bills (vehicle_id, billed_at desc);
create index if not exists petro_fuel_bills_date on public.petro_fuel_bills (billed_at desc);
create index if not exists petro_fuel_bills_driver on public.petro_fuel_bills (driver_id, billed_at desc);
create table if not exists public.petro_service_bills (id bigint primary key, kind text, created_at_petro timestamptz, vehicle_id bigint, plate_ar text, branch text, products text, service_center text, cost numeric, cost_inc_vat numeric, doc_type text, raw jsonb, synced_at timestamptz default now());
create index if not exists petro_service_bills_vehicle on public.petro_service_bills (vehicle_id, created_at_petro desc);
create table if not exists public.petro_washing_bills (id bigint primary key, created_at_petro timestamptz, vehicle_id bigint, plate_ar text, branch text, washing_center text, washing_type text, worker_name text, cost numeric, cost_inc_vat numeric, raw jsonb, synced_at timestamptz default now());
create table if not exists public.petro_odometer_report (month text, vehicle_id bigint, plate_en text, branch text, mileage numeric, liters numeric, total_cost numeric, km_per_liter numeric, consumption_rate numeric, effective_rate numeric, consumption_ratio text, diff text, diff_color text, first_odometer bigint, last_odometer bigint, filling_times int, raw jsonb, synced_at timestamptz default now(), primary key (month, vehicle_id));
create table if not exists public.petro_oil_change_due (vehicle_id bigint primary key, plate_ar text, plate_en text, branch text, current_odometer bigint, last_oil_odometer bigint, service_interval_km int, should_change_at bigint, remaining_km bigint, last_change_date date, oil_product text, raw jsonb, synced_at timestamptz default now());
create table if not exists public.petro_ledger (month text, num text, entry_date date, statement text, debit numeric, credit numeric, balance numeric, raw jsonb, synced_at timestamptz default now(), primary key (month, num));

do $$
declare t text;
begin
  foreach t in array array['petro_settings','petro_sync_runs','petro_balances','petro_branches','petro_vehicles','petro_drivers','petro_fuel_bills','petro_service_bills','petro_washing_bills','petro_odometer_report','petro_oil_change_due','petro_ledger']
  loop
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
  foreach t in array array['petro_sync_runs','petro_balances','petro_branches','petro_vehicles','petro_drivers','petro_fuel_bills','petro_service_bills','petro_washing_bills','petro_odometer_report','petro_oil_change_due','petro_ledger']
  loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "staff read %1$s" on public.%1$I for select to authenticated using ((select public.has_any_role((select auth.uid()), array[''owner'',''ops_manager'',''fleet_supervisor'',''accountant'',''maintenance'']::public.app_role[])))', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;
revoke all on public.petro_settings from anon, authenticated;

create or replace view public.petro_fuel_bills_v with (security_invoker = true) as
select b.*, v.plate_key, v.plate_en from public.petro_fuel_bills b left join public.petro_vehicles v on v.id = b.vehicle_id;

create or replace view public.petro_status with (security_invoker = true) as
select (select max(finished_at) from public.petro_sync_runs where ok) as last_successful_sync,
       (select ok from public.petro_sync_runs where finished_at is not null order by id desc limit 1) as last_run_ok;
grant select on public.petro_fuel_bills_v, public.petro_status to authenticated;

create or replace function public.petro_token_expiry() returns timestamptz
language sql stable security definer set search_path = public as $$
  select case when public.has_any_role(auth.uid(), array['owner','ops_manager','fleet_supervisor','accountant','maintenance']::public.app_role[])
    then (select expires_at from public.petro_settings where id = 1) end
$$;
revoke execute on function public.petro_token_expiry() from public, anon;
grant execute on function public.petro_token_expiry() to authenticated;