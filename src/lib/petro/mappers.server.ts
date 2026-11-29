// @ts-nocheck -- vendored Petro mappers (supplied by owner)
// Pure functions: Petro API rows → Supabase table rows. No I/O, so they are easy to test.
import { normalizePlate } from "./client.server";

type Row = Record<string, any>;

/** "3,787.620" | "% -100" | 12 → number | null */
export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "" || v === "-") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const n = parseFloat(String(v).replace(/[,%\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}
export const int = (v: unknown) => {
  const n = num(v);
  return n === null ? null : Math.round(n);
};
const txt = (v: unknown) => (v === null || v === undefined ? null : String(v).trim() || null);
const bool = (v: unknown) => (v === null || v === undefined ? null : v === true || v === 1 || v === "1");

/** Petro shows Saudi local time (UTC+3). "2026-11-29 01:52:32" or "2026-11-28 10:22 AM" → ISO */
export function ksaTime(v: unknown): string | null {
  if (!v) return null;
  const s = String(v).trim();
  let m = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (m) return `${m[1]}T${m[2]}:${m[3]}:${m[4] ?? "00"}+03:00`;
  m = s.match(/^(\d{4}-\d{2}-\d{2}) (\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m) {
    let h = Number(m[2]) % 12;
    if (m[4].toUpperCase() === "PM") h += 12;
    return `${m[1]}T${String(h).padStart(2, "0")}:${m[3]}:00+03:00`;
  }
  m = s.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (m) return `${m[1]}T00:00:00+03:00`;
  return null;
}
const dateOnly = (v: unknown) => {
  const m = String(v ?? "").match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
};

export function mapBalance(d: Row) {
  return {
    total_balance: num(d.total_balance),
    wallet_balance: num(d.wallet_balance),
    petrol_balance: num(d.petrol_balance),
    washing_balance: num(d.washing_balance),
    service_balance: num(d.service_balance),
    active_drivers: int(d.activeDelegates),
    active_branches: int(d.activeBranches),
    raw: d,
  };
}

export function mapBranch(b: Row) {
  return {
    id: int(b.company_branch_id),
    title: txt(b.title),
    city: txt(b.city_title),
    active: bool(b.active),
    petrol_balance: num(b.petrol_balance),
    washing_balance: num(b.washing_balance),
    services_balance: num(b.services_balance),
    vehicles_count: int(b.vehicles_count),
    max_vehicles_num: int(b.max_vehicles_num),
    raw: b,
    synced_at: new Date().toISOString(),
  };
}

export function mapVehicle(v: Row) {
  return {
    id: int(v.id),
    plate_key: normalizePlate(String(v.num_en ?? ""), String(v.letter_en ?? "")) || null,
    plate_ar: txt(v.vehicle),
    plate_en: txt(`${v.num_en ?? ""} ${v.letter_en ?? ""}`),
    branch: txt(v.branch),
    brand: txt(v.brand),
    car_type: txt(v.car_type),
    fuel_type: txt(v.fuel_type),
    odometer: int(v.odometer),
    consumption_rate: num(v.consumption_rate),
    status: int(v.status),
    is_blocked: bool(v.is_blocked),
    has_nfc: bool(v.has_nfc),
    license_expiry: txt(v.license_expiry),
    insurance_expiry: txt(v.insurance_expiry),
    raw: v,
    synced_at: new Date().toISOString(),
  };
}

export function mapDriver(d: Row) {
  return {
    id: int(d.id),
    name: txt(d.name),
    code: txt(d.code),
    username: txt(d.username),
    mobile: txt(d.mobile),
    active: bool(d.active),
    branch: txt(d.company_branch_title_ar),
    vehicle_ids: Array.isArray(d.vehicles) ? d.vehicles.map((x: Row) => int(x.id)).filter((x: number | null) => x !== null) : [],
    raw: d,
    synced_at: new Date().toISOString(),
  };
}

export function mapFuelBill(b: Row) {
  return {
    id: int(b.id),
    billed_at: ksaTime(b.date),
    vehicle_id: int(b.vehicle_id),
    plate_ar: txt(b.vehicle),
    branch: txt(b.branch),
    driver_id: int(b.delegate_id),
    driver_name: txt(b.delegate_name),
    fuel_type: txt(b.fuel_type_title),
    fuel_price: num(b.fuel_price),
    liters: num(b.number_of_liters),
    cost: num(b.cost),
    cost_inc_vat: num(b.cost_inc_vat),
    service_fee: num(b.service_fee),
    odometer: int(b.odo),
    station: txt(b.station),
    station_branch: txt(b.station_branch),
    lat: num(b.lat),
    lng: num(b.lng),
    odometer_image: txt(b.odometer_image),
    raw: b,
    synced_at: new Date().toISOString(),
  };
}

export function mapServiceBill(b: Row, kind: string) {
  return {
    id: int(b.id),
    kind,
    created_at_petro: ksaTime(b.created_at),
    vehicle_id: int(b.vehicle_id),
    plate_ar: txt(b.vehicle),
    branch: txt(b.company_branch_title),
    products: txt(b.products),
    service_center: txt(b.service_center_name),
    cost: num(b.cost),
    cost_inc_vat: num(b.cost_inc_vat),
    doc_type: txt(b.type),
    raw: b,
    synced_at: new Date().toISOString(),
  };
}

export function mapWashingBill(b: Row) {
  return {
    id: int(b.id),
    created_at_petro: ksaTime(b.created_at),
    vehicle_id: int(b.vehicle_id),
    plate_ar: txt(b.vehicle),
    branch: txt(b.company_branch_title),
    washing_center: txt(b.washing_center),
    washing_type: txt(b.washing_types_title),
    worker_name: txt(b.worker_name),
    cost: num(b.cost),
    cost_inc_vat: num(b.cost_inc_vat),
    raw: b,
    synced_at: new Date().toISOString(),
  };
}

export function mapOdometer(r: Row, month: string) {
  return {
    month,
    vehicle_id: int(r.id),
    plate_en: txt(`${r.num_english ?? ""} ${r.letter_english ?? ""}`),
    branch: txt(r.company_branch_title),
    mileage: num(r.mileage),
    liters: num(r.total_liters),
    total_cost: num(r.total_cost),
    km_per_liter: num(r.km_per_liter),
    consumption_rate: num(r.consumption_rate),
    effective_rate: num(r.effective_rate),
    consumption_ratio: txt(r.consumption_ratio),
    diff: txt(r.diff),
    diff_color: txt(r.diff_color),
    first_odometer: int(r.firstodometer),
    last_odometer: int(r.endodometer),
    filling_times: int(r.filling_times),
    raw: r,
    synced_at: new Date().toISOString(),
  };
}

export function mapOilDue(r: Row) {
  const v = r.vehicle ?? {};
  return {
    vehicle_id: int(v.id),
    plate_ar: txt(v.plate_number),
    plate_en: txt(`${v.num_english ?? ""} ${v.letter_english ?? ""}`),
    branch: txt(r.branch?.title),
    current_odometer: int(r.current_odometer),
    last_oil_odometer: int(r.last_odometer),
    service_interval_km: int(r.service_internal_km),
    should_change_at: int(r.should_change_oil_at_odometer),
    remaining_km: int(r.remaining_odometer),
    last_change_date: dateOnly(r.last_oil_change_date),
    oil_product: txt(r.oil_product_name),
    raw: r,
    synced_at: new Date().toISOString(),
  };
}

export function mapLedger(r: Row, month: string) {
  return {
    month,
    num: String(r.num ?? ""),
    entry_date: dateOnly(r.date),
    statement: txt(r.statement),
    debit: num(r.debit),
    credit: num(r.credit),
    balance: num(r.balance),
    raw: r,
    synced_at: new Date().toISOString(),
  };
}
