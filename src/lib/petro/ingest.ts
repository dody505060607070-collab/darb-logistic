// Pure helpers for rows the PetroApp browser extension pushes to /api/public/petro/sync.
// The server never contacts PetroApp: it only validates, whitelists and stores what the extension sends.

type Kind = "t" | "n" | "i" | "b" | "ts" | "d" | "j" | "ia";
type Spec = { table: string; onConflict: string | null; cols: Record<string, Kind> };

const BILL = { vehicle_id: "i", plate_ar: "t", branch: "t", cost: "n", cost_inc_vat: "n", raw: "j" } as const;

export const PETRO_TABLES: Record<string, Spec> = {
  balances: { table: "petro_balances", onConflict: null, cols: { total_balance: "n", wallet_balance: "n", petrol_balance: "n", washing_balance: "n", service_balance: "n", active_drivers: "i", active_branches: "i", raw: "j" } },
  branches: { table: "petro_branches", onConflict: "id", cols: { id: "i", title: "t", city: "t", active: "b", petrol_balance: "n", washing_balance: "n", services_balance: "n", vehicles_count: "i", max_vehicles_num: "i", raw: "j" } },
  vehicles: { table: "petro_vehicles", onConflict: "id", cols: { id: "i", plate_key: "t", plate_ar: "t", plate_en: "t", branch: "t", brand: "t", car_type: "t", fuel_type: "t", odometer: "i", consumption_rate: "n", status: "i", is_blocked: "b", has_nfc: "b", license_expiry: "t", insurance_expiry: "t", raw: "j" } },
  drivers: { table: "petro_drivers", onConflict: "id", cols: { id: "i", name: "t", code: "t", username: "t", mobile: "t", active: "b", branch: "t", vehicle_ids: "ia", raw: "j" } },
  fuel_bills: { table: "petro_fuel_bills", onConflict: "id", cols: { id: "i", billed_at: "ts", ...BILL, driver_id: "i", driver_name: "t", fuel_type: "t", fuel_price: "n", liters: "n", service_fee: "n", odometer: "i", station: "t", station_branch: "t", lat: "n", lng: "n", odometer_image: "t" } },
  service_bills: { table: "petro_service_bills", onConflict: "id", cols: { id: "i", kind: "t", created_at_petro: "ts", ...BILL, products: "t", service_center: "t", doc_type: "t" } },
  washing_bills: { table: "petro_washing_bills", onConflict: "id", cols: { id: "i", created_at_petro: "ts", ...BILL, washing_center: "t", washing_type: "t", worker_name: "t" } },
  odometer: { table: "petro_odometer_report", onConflict: "month,vehicle_id", cols: { month: "t", vehicle_id: "i", plate_en: "t", branch: "t", mileage: "n", liters: "n", total_cost: "n", km_per_liter: "n", consumption_rate: "n", effective_rate: "n", consumption_ratio: "t", diff: "t", diff_color: "t", first_odometer: "i", last_odometer: "i", filling_times: "i", raw: "j" } },
  oil_due: { table: "petro_oil_change_due", onConflict: "vehicle_id", cols: { vehicle_id: "i", plate_ar: "t", plate_en: "t", branch: "t", current_odometer: "i", last_oil_odometer: "i", service_interval_km: "i", should_change_at: "i", remaining_km: "i", last_change_date: "d", oil_product: "t", raw: "j" } },
  ledger: { table: "petro_ledger", onConflict: "month,num", cols: { month: "t", num: "t", entry_date: "d", statement: "t", debit: "n", credit: "n", balance: "n", raw: "j" } },
};

/** "3,787.620" | "% -100" | 12 → number | null */
export function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "" || v === "-") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const n = parseFloat(String(v).replace(/[,%\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function coerce(v: unknown, k: Kind): unknown {
  if (v === undefined || v === null) return null;
  switch (k) {
    case "n": return toNum(v);
    case "i": { const n = toNum(v); return n === null ? null : Math.round(n); }
    case "b": return v === true || v === 1 || v === "1" || v === "true" ? true : v === false || v === 0 || v === "0" || v === "false" ? false : null;
    case "ts": { const t = Date.parse(String(v)); return Number.isFinite(t) ? new Date(t).toISOString() : null; }
    case "d": { const s = String(v).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null; }
    case "j": return typeof v === "object" ? v : null;
    case "ia": return Array.isArray(v) ? v.map((x) => toNum(x)).filter((x): x is number => x !== null).map(Math.round) : null;
    default: { const s = String(v).trim(); return s ? s.slice(0, 2000) : null; }
  }
}

/** Keep only known columns, coerce types, drop rows missing their conflict key. */
export function cleanRows(key: string, input: unknown, syncedAt: string): Record<string, unknown>[] {
  const spec = PETRO_TABLES[key];
  if (!spec) return [];
  const list = Array.isArray(input) ? input : input && typeof input === "object" ? [input] : [];
  const keys = spec.onConflict ? spec.onConflict.split(",") : [];
  const out: Record<string, unknown>[] = [];
  for (const r of list.slice(0, 20000)) {
    if (!r || typeof r !== "object") continue;
    const row: Record<string, unknown> = {};
    for (const [c, k] of Object.entries(spec.cols)) if (c in (r as object)) row[c] = coerce((r as Record<string, unknown>)[c], k);
    if (keys.some((c) => row[c] === null || row[c] === undefined)) continue;
    if (key === "balances") row["captured_at"] = syncedAt; else row["synced_at"] = syncedAt;
    out.push(row);
  }
  return out;
}

/** Darb plate → PetroApp plate_key: digits + Latin letters, no spaces/dashes, upper case (e.g. 7064BHD). */
export function plateKey(plate: string | null | undefined): string {
  return String(plate ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
}

export function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
/** Arabic plate in any form ("4208 - أ ط م" or "٤ ٢ ٠ ٨ - ا ط م") → one comparable key (4208اطم). */
export function arPlateKey(plate: string | null | undefined): string {
  return String(plate ?? "")
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي")
    .replace(/[^0-9\u0621-\u064A]/g, "");
}
