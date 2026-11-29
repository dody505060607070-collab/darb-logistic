// @ts-nocheck -- vendored Petro client (supplied by owner), kept verbatim
/**
 * Petro App — company dashboard private API client
 * Reverse-engineered with reverse-api-engineer (run petroapp0228) from the live
 * dashboard at https://app.petroapp.com.sa/company (53 endpoints captured).
 *
 * Zero dependencies. Works in Deno (Supabase Edge Functions / Lovable), Node 18+, Bun.
 *
 * Auth: `Authorization: Bearer <JWT>`. The JWT is the value of localStorage["token"]
 * on app.petroapp.com.sa after logging in. It lives ~14 days, then you must log in
 * again (the account has 2FA, so the login cannot be automated safely) and update
 * the PETRO_TOKEN secret.
 */

export const PETRO_BASE_URL = "https://app.petroapp.com.sa/dashboard_api/";

// ───────────────────────── types ─────────────────────────

export type Lang = "ar" | "en";
export type Query = Record<string, string | number | boolean | null | undefined | Array<string | number>>;

export interface PageMeta {
  current_page: number;
  from: number | null;
  last_page: number;
  per_page: number;
  to: number | null;
  total: number;
  path?: string;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
  links?: { first: string; last: string; prev: string | null; next: string | null };
  status?: boolean;
  /** Extra top-level fields some lists return (totals, order_columns, additional_columns…) */
  [extra: string]: unknown;
}

export interface Envelope<T> {
  status: boolean;
  data: T;
  message?: string;
  [extra: string]: unknown;
}

export interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
  order_by?: string;
  order_type?: "asc" | "desc" | "";
}

/** Range in Petro's format "YYYY/MM/DD-YYYY/MM/DD" (used by `dates=`). */
export interface DateRange {
  from: string | Date;
  to: string | Date;
}

export interface DashboardData {
  total_balance: number;
  total_balance_inc_vat: number;
  wallet_balance: number;
  wallet_balance_inc_vat?: number;
  petrol_balance: number;
  washing_balance: number;
  service_balance: number;
  activeDelegates: number;
  inactiveDelegates: number;
  activeBranches: number;
  inactiveBranches: number;
  free_balance: { free_petrol_balance: string; free_service_balance: string; free_washing_balance: string };
  currency: string;
  vehicles_status: { activated: number; suspended: number };
}

export interface CompanyProfile {
  trade_name: string;
  mobile_number: string;
  email: string;
  commercial_record_num: string;
  tax_number: string;
  zip_code: number;
  building_num: number;
  city: string;
  city_id: number;
  region_id: number;
  district_id?: number;
  enable_2fa: boolean;
  [k: string]: unknown;
}

export interface Branch {
  company_branch_id: number;
  title: string;
  city_title: string;
  city_id: number;
  region: string;
  district: string;
  active: 0 | 1;
  username: string;
  suspend: 0 | 1;
  created_at: string;
  users_count: number;
  petrol_balance: number;
  washing_balance: number;
  services_balance: number;
  max_vehicles_num: number;
  vehicles_count: number;
  [k: string]: unknown;
}

export interface Vehicle {
  id: number;
  branch: string;
  brand: string;
  fuel_type: string;
  consumption_rate: string;
  odometer: number;
  internal_id: string;
  status: number;
  current_consumption: string;
  washing_model: string;
  has_nfc: boolean;
  suspend: 0 | 1;
  car_type: string;
  vehicle_model_type: { id: number; name: string };
  /** Arabic plate, e.g. "٥ ٩ ٠ ٥ - ا ر س" */
  vehicle: string;
  letter_ar: string;
  letter_en: string;
  num_en: string;
  num_ar: string;
  consumption_type: string;
  is_blocked: boolean;
  license_expiry: string | null;
  insurance_expiry: string | null;
  [k: string]: unknown;
}

export interface Delegate {
  id: number;
  name: string;
  code: string;
  username: string;
  mobile: string;
  active: 0 | 1;
  email: string | null;
  image?: string;
  vehicles: Array<{ id: number; vehicle: string; letter_en: string; num_en: string; [k: string]: unknown }>;
  created_at: string;
  company_branch_title_ar: string;
  allow_to_use_any_vehicle: 0 | 1;
  [k: string]: unknown;
}

export interface FuelBill {
  id: number;
  branch: string;
  vehicle_id: number;
  vehicle: string;
  internal_id: string;
  fuel_type_title: string;
  fuel_price: string;
  cost: string;
  cost_inc_vat: string;
  service_fee: string;
  number_of_liters: string;
  odo: number;
  delegate_id: number;
  delegate_name: string;
  date: string;
  station: string;
  station_branch: string;
  lat: number;
  lng: number;
  odometer_image: string | null;
  fuel_pump_image?: string | null;
  [k: string]: unknown;
}

export interface FuelBillsPage extends Paginated<FuelBill> {
  total_liters: string;
  total_cost: string;
  total_service_fee: string;
  total: string;
  total_inc_vat: string;
}

export interface OdoReportRow {
  id: number;
  company_branch_title: string;
  vehicle: string;
  vehicle_internal_id: string;
  car_type: string;
  fuel_type: string;
  total_cost: string;
  total_liters: number;
  consumption_rate: string;
  firstodometer: number;
  endodometer: number;
  mileage: number;
  effective_rate: string;
  consumption_ratio: string;
  km_per_liter: string;
  filling_times: number;
  letter_english: string;
  num_english: string;
  [k: string]: unknown;
}

export interface ServiceBill {
  id: number;
  company_branch_title: string;
  vehicle_id: number;
  vehicle: string;
  products: string;
  service_center_name: string;
  vat_percent: number;
  cost: number;
  cost_inc_vat: number;
  created_at: string;
  type: string;
  [k: string]: unknown;
}

export interface WashingBill {
  id: number;
  vehicle_id: number;
  vehicle: string;
  company_branch_title: string;
  washing_center: string;
  worker_name: string;
  cost: string;
  cost_inc_vat: string;
  washing_types_title: string;
  vehicle_model_type_title: string;
  created_at: string;
  [k: string]: unknown;
}

export interface LedgerRow {
  num: number | string;
  date: string;
  statement: string;
  debit: string;
  credit: string;
  balance: string;
  attachment: string | null;
  attachment_type: string | null;
}

export type ServiceKind = "oil" | "filter" | "battery" | "tire";

// ───────────────────────── errors ─────────────────────────

export class PetroApiError extends Error {
  constructor(message: string, public status: number, public body: unknown, public endpoint: string) {
    super(message);
    this.name = "PetroApiError";
  }
}

/** 401 — the PETRO_TOKEN expired (≈14 days) or is wrong. Log in again and update the secret. */
export class PetroAuthError extends PetroApiError {
  constructor(body: unknown, endpoint: string) {
    super("Petro token expired or invalid (401). Log in to app.petroapp.com.sa and update PETRO_TOKEN.", 401, body, endpoint);
    this.name = "PetroAuthError";
  }
}

// ───────────────────────── helpers ─────────────────────────

const pad = (n: number) => String(n).padStart(2, "0");
const toDate = (d: string | Date) => (d instanceof Date ? d : new Date(d));

/** 2026-11-01 → "2026/11/01" */
export function slashDate(d: string | Date): string {
  const x = toDate(d);
  return `${x.getFullYear()}/${pad(x.getMonth() + 1)}/${pad(x.getDate())}`;
}
/** 2026-11-01 → "2026-11-01" */
export function dashDate(d: string | Date): string {
  const x = toDate(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}
/** {from,to} → "2026/11/01-2026/11/29" */
export function petroRange(r: DateRange): string {
  return `${slashDate(r.from)}-${slashDate(r.to)}`;
}
/** Date → "November-2026" (used by monthly endpoints) */
export function petroMonth(d: string | Date): string {
  const x = toDate(d);
  const m = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${m[x.getMonth()]}-${x.getFullYear()}`;
}
/** Date → "2026-11" */
export function yearMonth(d: string | Date): string {
  const x = toDate(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}`;
}
export function thisMonth(): DateRange {
  const now = new Date();
  return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
}

function listDefaults(p: ListParams = {}): Query {
  return {
    limit: p.limit ?? 50,
    page: p.page ?? 1,
    order_by: p.order_by ?? "",
    order_type: p.order_type ?? "",
    search: p.search ?? "",
  };
}

function buildQuery(q: Query = {}): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) v.forEach((item, i) => sp.append(`${k}[${i}]`, String(item)));
    else sp.append(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

const SERVICE_BELONGS: Record<ServiceKind, string[]> = {
  oil: ["oil", "filter"],
  filter: ["oil", "filter"],
  battery: ["battery"],
  tire: ["tire"],
};

// ───────────────────────── client ─────────────────────────

export interface PetroClientOptions {
  /** JWT from localStorage["token"] on app.petroapp.com.sa */
  token: string;
  lang?: Lang;
  baseUrl?: string;
  /** Optional value of localStorage["device_fingerprint"]; not required. */
  fingerprint?: string;
  /** Delay between pages in paginate()/all() (ms). Be gentle with their server. */
  pageDelayMs?: number;
  fetch?: typeof fetch;
}

export class PetroClient {
  private token: string;
  private lang: Lang;
  private baseUrl: string;
  private fingerprint?: string;
  private pageDelayMs: number;
  private f: typeof fetch;

  constructor(opts: PetroClientOptions) {
    if (!opts?.token) throw new Error("PetroClient: token is required (PETRO_TOKEN)");
    this.token = opts.token.replace(/^Bearer\s+/i, "").trim();
    this.lang = opts.lang ?? "ar";
    this.baseUrl = opts.baseUrl ?? PETRO_BASE_URL;
    this.fingerprint = opts.fingerprint;
    this.pageDelayMs = opts.pageDelayMs ?? 250;
    this.f = opts.fetch ?? fetch.bind(globalThis);
  }

  /** Seconds until the JWT expires (negative = expired). null if not decodable. */
  tokenSecondsLeft(): number | null {
    try {
      const b64 = this.token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      const payload = JSON.parse(atob(b64));
      return payload.exp ? Math.round(payload.exp - Date.now() / 1000) : null;
    } catch {
      return null;
    }
  }

  /** Low-level call. `path` is relative to /dashboard_api/. */
  async request<T = unknown>(method: "GET" | "POST", path: string, opts: { query?: Query; body?: unknown } = {}): Promise<T> {
    const url = this.baseUrl + path.replace(/^\//, "") + buildQuery(opts.query);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.token}`,
      lang: this.lang,
      "App-Name": "company",
    };
    if (this.fingerprint) headers["finger-print"] = this.fingerprint;

    const res = await this.f(url, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    const text = await res.text();
    let json: unknown = text;
    try {
      json = text ? JSON.parse(text) : null;
    } catch { /* non-JSON */ }

    if (res.status === 401) throw new PetroAuthError(json, path);
    if (!res.ok) throw new PetroApiError(`Petro ${method} ${path} → HTTP ${res.status}`, res.status, json, path);
    return json as T;
  }

  get<T = unknown>(path: string, query?: Query) {
    return this.request<T>("GET", path, { query });
  }

  /** Iterate every page of a Laravel-paginated endpoint. */
  async *paginate<T = Record<string, unknown>>(path: string, query: Query = {}, maxPages = 500): AsyncGenerator<T, void, unknown> {
    let page = Number(query.page ?? 1);
    for (let i = 0; i < maxPages; i++) {
      const res = await this.get<Paginated<T>>(path, { limit: 100, ...query, page });
      for (const row of res.data ?? []) yield row;
      const last = res.meta?.last_page ?? page;
      if (!res.data?.length || page >= last) return;
      page++;
      if (this.pageDelayMs) await new Promise((r) => setTimeout(r, this.pageDelayMs));
    }
  }

  /** Collect every page into one array. */
  async all<T = Record<string, unknown>>(path: string, query: Query = {}, maxPages = 500): Promise<T[]> {
    const out: T[] = [];
    for await (const row of this.paginate<T>(path, query, maxPages)) out.push(row);
    return out;
  }

  // ───────── Overview & account ─────────

  /** Balances (main/petrol/washing/services), active drivers & branches. */
  dashboard() { return this.get<Envelope<DashboardData>>("dashboard_data"); }
  profile() { return this.get<Envelope<CompanyProfile>>("profile"); }
  renewalDetails(enableIntegration = 0) { return this.get<Envelope<Record<string, unknown>>>("renewal_details", { enable_integration: enableIntegration }); }
  packagesRequests(p: ListParams = {}) { return this.get<Paginated<Record<string, unknown>>>("packages_requests", listDefaults(p)); }
  smsPackages(p: ListParams = {}) { return this.get<Paginated<Record<string, unknown>>>("sms_packages/user_packages", listDefaults(p)); }

  // ───────── Wallet & ledger ─────────

  wallet() { return this.get<Envelope<Record<string, unknown>>>("wallet"); }
  paymentTypes() { return this.get<{ status: boolean; payment_type: Record<string, string> }>("list_payment_type"); }
  /** Top-up / balance requests. status / payment_type / operation_type: blank = all. */
  balanceRequests(range: DateRange = thisMonth(), p: ListParams & { status?: string; payment_type?: string; operation_type?: string } = {}) {
    return this.get<Paginated<Record<string, unknown>>>("balance_requests", {
      limit: p.limit ?? 50, page: p.page ?? 1, dates: petroRange(range),
      status: p.status ?? " ", payment_type: p.payment_type ?? " ", operation_type: p.operation_type ?? " ",
    });
  }
  /** Company account statement (debit/credit/balance). POST with {dates}. */
  ledger(range: DateRange = thisMonth()) {
    return this.request<{ data: LedgerRow[]; status: boolean }>("POST", "company_ledger", { body: { dates: petroRange(range) } });
  }

  // ───────── Branches ─────────

  branches(p: ListParams & { active?: 0 | 1 } = {}) {
    return this.get<Paginated<Branch>>("companyBranches", { ...listDefaults({ order_by: "created_at", order_type: "desc", ...p }), active: p.active ?? 1 });
  }
  allBranches(active: 0 | 1 = 1) { return this.all<Branch>("companyBranches", { order_by: "created_at", order_type: "desc", search: "", active }); }
  branchTransfers(range: DateRange = thisMonth(), p: ListParams = {}) {
    return this.get<Paginated<Record<string, unknown>>>("branches_balance_transfer_log", {
      ...listDefaults({ order_by: "created_at", order_type: "desc", ...p }),
      from_date: `${dashDate(range.from)} 00:00:00`, to_date: `${dashDate(range.to)} 23:59:59`, dates: petroRange(range),
    });
  }
  blockedStations(p: ListParams = {}) { return this.get<Paginated<Record<string, unknown>>>("company_blocked_stations", listDefaults({ order_by: "created_at", order_type: "desc", ...p })); }

  // ───────── Vehicles & drivers ─────────

  vehicles(p: ListParams & { status?: "all" | "1" | "0" } = {}) { return this.get<Paginated<Vehicle>>("vehicles", { ...listDefaults(p), status: p.status ?? "all" }); }
  allVehicles(status: "all" | "1" | "0" = "all") { return this.all<Vehicle>("vehicles", { order_by: "", order_type: "", search: "", status }); }
  /** Lookups for the vehicle form: plate letters, fuel types, branches… */
  vehiclesData() { return this.get<Envelope<Record<string, unknown>>>("vehicles_data"); }
  carTypes() { return this.get<Envelope<Array<{ id: number; title: string; type: string; display_name: string }>>>("car_types"); }
  vehicleModels() { return this.get<Envelope<Array<{ id: number; title: string }>>>("vehicles_models"); }
  fuelTypes() { return this.get<Envelope<Array<{ id: number; type: string; name: string; color: string; price: string }>>>("branches/fuel_types"); }
  /** Drivers (Petro calls them "delegates"). */
  delegates(p: ListParams & { active?: 0 | 1; vehicle_id?: number | "" } = {}) {
    return this.get<Paginated<Delegate>>("delegates", { ...listDefaults(p), active: p.active ?? 1, vehicle_id: p.vehicle_id ?? "" });
  }
  allDelegates(active: 0 | 1 = 1) { return this.all<Delegate>("delegates", { order_by: "", order_type: "", search: "", active, vehicle_id: "" }); }
  tripLogs(p: ListParams = {}) { return this.get<Paginated<Record<string, unknown>>>("vehicles_trip_log", listDefaults(p)); }
  shifts(p: ListParams = {}) { return this.get<Paginated<Record<string, unknown>>>("company_shifts", { limit: p.limit ?? 50, page: p.page ?? 1, order_type: p.order_type ?? "" }); }
  serviceGroups(p: ListParams = {}) { return this.get<Paginated<{ id: number; name: string; active: number }>>("company_service_groups", listDefaults(p)); }
  /** NFC tag operations log. */
  operationLog(p: ListParams & { nfc_status?: number; nfc_type?: number } = {}) {
    return this.get<Paginated<Record<string, unknown>>>("operation_log", { limit: p.limit ?? 50, page: p.page ?? 1, order_by: "", order_type: "", nfc_status: p.nfc_status ?? 0, nfc_type: p.nfc_type ?? 0 });
  }

  // ───────── Fuel ─────────

  /** Every fuel fill-up: vehicle, driver, litres, cost, odometer, station, GPS, photos. */
  fuelBills(range: DateRange = thisMonth(), p: ListParams = {}) {
    return this.get<FuelBillsPage>("bills", { ...listDefaults(p), date_filter: "time_frame", dates: petroRange(range) });
  }
  allFuelBills(range: DateRange = thisMonth()) { return this.all<FuelBill>("bills", { order_by: "", order_type: "", search: "", date_filter: "time_frame", dates: petroRange(range) }); }
  pendingFuelBills() { return this.get<Paginated<Record<string, unknown>>>("company_bills_request"); }
  fuelVatBills(month: string | Date = new Date(), p: ListParams = {}) {
    return this.get<Envelope<unknown> | Paginated<Record<string, unknown>>>("fuel_vat_bills", { limit: p.limit ?? 50, page: p.page ?? 1, order_by: "", month: petroMonth(month) });
  }
  /** Per-vehicle km, litres, km/L, consumption vs. target — great for matching odometers. */
  odometerReport(range: DateRange = thisMonth(), p: ListParams = {}) {
    return this.get<Paginated<OdoReportRow>>("odo_reports", {
      limit: p.limit ?? 50, page: p.page ?? 1, date_filter: "time_frame",
      date_from: dashDate(range.from), date_to: dashDate(range.to), _dates: petroRange(range),
    });
  }
  allOdometerReport(range: DateRange = thisMonth()) {
    return this.all<OdoReportRow>("odo_reports", { date_filter: "time_frame", date_from: dashDate(range.from), date_to: dashDate(range.to), _dates: petroRange(range) });
  }
  consumptionByBranch(range: DateRange = thisMonth(), p: ListParams = {}) {
    return this.get<Paginated<Record<string, unknown>>>("total-consumption-by-branch", { ...listDefaults(p), dates: petroRange(range) });
  }
  fillingFrequency(range: DateRange = thisMonth(), p: ListParams = {}) {
    return this.get<Paginated<Record<string, unknown>>>("filling_frequency_by_car", { limit: p.limit ?? 50, page: p.page ?? 1, order_by: "", order_type: "", dates: petroRange(range) });
  }
  /** fromMonth/toMonth like "2026-11" */
  vehicleConsumptionRate(fromMonth: string | Date = new Date(), toMonth?: string | Date, p: ListParams = {}) {
    const from = yearMonth(fromMonth);
    const to = toMonth ? yearMonth(toMonth) : yearMonth(new Date(toDate(fromMonth).getFullYear(), toDate(fromMonth).getMonth() + 1, 1));
    return this.get<Paginated<Record<string, unknown>>>("consumption_rate_vehicles", { limit: p.limit ?? 50, page: p.page ?? 1, order_by: "", order_type: "", date_from: from, date_to: to });
  }
  driverConsumptionRate(fromMonth: string | Date = new Date(), toMonth?: string | Date, p: ListParams = {}) {
    const from = yearMonth(fromMonth);
    const to = toMonth ? yearMonth(toMonth) : yearMonth(new Date(toDate(fromMonth).getFullYear(), toDate(fromMonth).getMonth() + 1, 1));
    return this.get<Paginated<Record<string, unknown>>>("consumption_rate_delegates", { limit: p.limit ?? 50, page: p.page ?? 1, order_by: "", order_type: "", date_from: from, date_to: to });
  }
  monthlyConsumptionStatement(month: string | Date = new Date(), p: ListParams = {}) {
    return this.get<Paginated<Record<string, unknown>>>("monthly_consumption_statement", { limit: p.limit ?? 50, page: p.page ?? 1, monthly: petroMonth(month) });
  }
  consumptionBillsReport() { return this.get<Envelope<unknown>>("consumption_bills_report"); }

  // ───────── Maintenance services (oil, filters, batteries, tyres) ─────────

  serviceCategories() { return this.get<Envelope<Record<string, { id: number; name: string; type: string | null }>>>("parent_categories"); }
  serviceBills(kind: ServiceKind = "oil", range: DateRange = thisMonth(), p: ListParams = {}) {
    return this.get<Paginated<ServiceBill>>("company_services_bills", { ...listDefaults(p), belongs_to: SERVICE_BELONGS[kind], dates: petroRange(range) });
  }
  serviceMonthlyReport(kind: ServiceKind = "oil") { return this.get<Envelope<unknown>>("services_monthly_report", { belongs_to: SERVICE_BELONGS[kind] }); }
  tireReport(p: ListParams = {}) { return this.get<Paginated<Record<string, unknown>>>("tire_report", listDefaults(p)); }
  /** Vehicles due/overdue for oil change by odometer. */
  oilChangeDue(p: ListParams = {}) { return this.get<Paginated<Record<string, unknown>>>("oil_change_due_report", { limit: p.limit ?? 50, page: p.page ?? 1 }); }
  supplyProducts(p: ListParams & { my_products?: 0 | 1 } = {}) {
    return this.get<Paginated<Record<string, unknown>>>("company_supply_products", { ...listDefaults(p), my_products: p.my_products ?? 0, tire_width: 0, tire_aspect_ratio: 0, tire_diameter: 0 });
  }
  supplyPurchases(p: ListParams = {}) { return this.get<Paginated<Record<string, unknown>>>("company_supply_products/purchases", { limit: p.limit ?? 50, page: p.page ?? 1, order_by: "", order_type: "" }); }
  serviceDeliveryAddresses(p: ListParams & { branch_id?: number } = {}) { return this.get<Paginated<Record<string, unknown>>>("company_services_delivery", { ...listDefaults(p), branch_id: p.branch_id ?? 0 }); }

  // ───────── Washing ─────────

  washingBills(range: DateRange = thisMonth(), p: ListParams = {}) { return this.get<Paginated<WashingBill>>("washing_bill", { ...listDefaults(p), dates: petroRange(range) }); }
  washingRequests() { return this.get<Paginated<Record<string, unknown>>>("washing_bills_request"); }
  washingPrices(p: ListParams = {}) { return this.get<Envelope<Record<string, unknown>>>("company/washing_cities_prices", { ...listDefaults(p), vehicle_model_id: "", washing_type_id: "" }); }

  // ───────── Audit & notifications ─────────

  actionLogs(range: DateRange = thisMonth(), p: ListParams = {}) {
    return this.get<Paginated<Record<string, unknown>>>("user_actions_logs", { ...listDefaults({ order_by: "created_at", order_type: "desc", ...p }), date_from: dashDate(range.from), date_to: dashDate(range.to) });
  }
  actionLogUsers() { return this.get<Envelope<Array<{ id: number; username: string }>>>("user_actions_logs/users"); }
  actionLogModels() { return this.get<Envelope<Array<{ key: string; label: string }>>>("user_actions_logs/action_models"); }
  customNotifications(p: ListParams = {}) { return this.get<Paginated<Record<string, unknown>>>("custom_notifications/list", listDefaults(p)); }

  // ───────── Stations map & lookups ─────────

  stationsMap() { return this.get<{ data: Array<{ id: number; title: string; lat: number; lng: number; service: unknown[] }>; status: boolean }>("stations_map"); }
  facilities() { return this.get<Envelope<Array<{ id: number; name: string; title: string }>>>("facilities_list"); }
  cities() { return this.get<Envelope<Array<{ id: number; title: string }>>>("cities"); }
}

// ───────────────────────── plate matching helper ─────────────────────────

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
/**
 * Normalises a Saudi plate so Petro and other systems can be joined:
 * "٧٠٦٤ - د ه ب", "7064 - B H D", "7064BHD" → "7064BHD".
 * Pass the Latin letters (letter_en / num_en) when available.
 */
export function normalizePlate(numbers: string, letters = ""): string {
  const digits = numbers.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))).replace(/\D/g, "");
  return digits + letters.replace(/[^A-Za-z]/g, "").toUpperCase();
}

