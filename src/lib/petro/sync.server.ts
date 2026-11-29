// @ts-nocheck -- ported from the owner-supplied petro-sync edge function
import { PetroAuthError, PetroClient, type DateRange, type ServiceKind } from "./client.server";
import { mapBalance, mapBranch, mapDriver, mapFuelBill, mapLedger, mapOdometer, mapOilDue, mapServiceBill, mapVehicle, mapWashingBill } from "./mappers.server";
import { adminClient, getPetroToken, jwtExp } from "./auth.server";

// Petro allows 60 requests/minute (x-ratelimit-limit). Stay under it and back off on 429.
function throttledFetch(minGapMs = 1100): typeof fetch {
  let last = 0;
  return async (input, init) => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const wait = last + minGapMs - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      last = Date.now();
      const res = await fetch(input, init);
      if (res.status !== 429) return res;
      await new Promise((r) => setTimeout(r, 15_000 * (attempt + 1)));
    }
    return fetch(input, init);
  };
}

const daysAgo = (n: number) => {
  const d = new Date(Date.now() + 3 * 3600_000); // KSA "today"
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};
const ksaToday = () => daysAgo(0);
const monthKey = (iso: string) => iso.slice(0, 7);
const monthRange = (ym: string): DateRange => {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const to = `${ym}-${String(last).padStart(2, "0")}`;
  return { from: `${ym}-01`, to: to > ksaToday() ? ksaToday() : to };
};

function chunk<T>(arr: T[], n = 500): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}


const LOGIN_MSG = "تنبيه من نظام شتاء: ربط بترو آب متوقف أو سينتهي قريبًا. افتح app.petroapp.com.sa على الكمبيوتر الذي عليه إضافة درب وسجّل الدخول (مع كود التحقق). سيتكرر هذا التنبيه حتى يعود الربط.";

/** WhatsApp the responsible staff (owner + ops manager) every 12h while the Petro login is missing, expired, OTP-blocked or < 24h from expiry. */
async function alertIfLoginNeeded(admin: any, ok: boolean, details: Record<string, unknown>) {
  try {
    const exp = details.tokenExpiresAt ? Date.parse(String(details.tokenExpiresAt)) : 0;
    const soon = exp > 0 && exp - Date.now() < 24 * 3600_000;
    const vals = Object.values(details).map(String).join(" ");
    const blocked = !ok && /NO_TOKEN|EXPIRED|AUTH|OTP|HTTP 40[13]/.test(vals);
    if (!ok && !details.error && /HTTP 403/.test(vals)) details.error = "PETRO_OTP_REQUIRED";
    details.loginNeeded = blocked || soon;
    if (blocked || soon) details.loginAlerts = (await admin.rpc("petro_login_alert", { p_body: LOGIN_MSG })).data ?? 0;
  } catch { /* alert is best-effort; sync result still recorded */ }
}

export async function runPetroSync(body: { from?: string; to?: string } = {}) {

  const admin = await adminClient();
  const token = await getPetroToken(admin);
  const { data: run } = await admin.from("petro_sync_runs").insert({ details: { trigger: body.from ? "backfill" : "cron" } }).select("id").single();
  const details: Record<string, unknown> = {};
  const finish = async (ok: boolean, status = 200) => {
    await alertIfLoginNeeded(admin, ok, details);
    await admin.from("petro_sync_runs").update({ finished_at: new Date().toISOString(), ok, details }).eq("id", run?.id);
    return { ok, status, details };
  };

  if (!token) { details.error = "NO_TOKEN"; return await finish(false, 400); }
  const exp = jwtExp(token);
  details.tokenExpiresAt = exp ? new Date(exp * 1000).toISOString() : null;
  if (exp && exp * 1000 < Date.now()) { details.error = "PETRO_TOKEN_EXPIRED"; return await finish(false, 401); }

  const { data: fpRow } = await admin.from("petro_settings").select("fingerprint").eq("id", 1).maybeSingle();
  const petro = new PetroClient({ token, fingerprint: (fpRow as any)?.fingerprint || undefined, fetch: throttledFetch(), pageDelayMs: 0 });

  const upsert = async (table: string, rows: Record<string, unknown>[], onConflict: string) => {
    const clean = rows.filter((r) => onConflict.split(",").every((k) => r[k.trim()] !== null && r[k.trim()] !== undefined));
    for (const part of chunk(clean)) {
      const { error } = await admin.from(table).upsert(part, { onConflict });
      if (error) throw new Error(`${table}: ${error.message}`);
    }
    return clean.length;
  };

  // Each step is independent: one failing endpoint doesn't stop the rest.
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try {
      details[name] = await fn();
    } catch (e) {
      if (e instanceof PetroAuthError) throw e;
      details[name] = `ERROR: ${(e as Error).message}`;
    }
  };

  const billRange: DateRange = body.from && body.to ? { from: body.from, to: body.to } : { from: daysAgo(2), to: ksaToday() };
  const serviceRange: DateRange = body.from && body.to ? billRange : { from: daysAgo(7), to: ksaToday() };
  const currentMonth = monthKey(ksaToday());
  const months = [currentMonth];
  if (Number(ksaToday().slice(8, 10)) <= 3) months.push(monthKey(daysAgo(5))); // close out last month

  try {
    await step("balances", async () => {
      const d = (await petro.dashboard()).data as unknown as Record<string, unknown>;
      const row = mapBalance(d);
      const { data: last } = await admin.from("petro_balances").select("total_balance, petrol_balance, washing_balance, service_balance, wallet_balance").order("captured_at", { ascending: false }).limit(1).maybeSingle();
      const same = last && ["total_balance", "petrol_balance", "washing_balance", "service_balance", "wallet_balance"].every((k) => Number((last as any)[k]) === Number((row as any)[k]));
      if (!same) await admin.from("petro_balances").insert(row);
      return same ? "unchanged" : "inserted";
    });
    await step("branches", async () => upsert("petro_branches", (await petro.allBranches(1)).map(mapBranch), "id"));
    await step("vehicles", async () => upsert("petro_vehicles", (await petro.allVehicles("all")).map(mapVehicle), "id"));
    await step("drivers", async () => {
      const active = await petro.allDelegates(1);
      const inactive = await petro.allDelegates(0);
      return upsert("petro_drivers", [...active, ...inactive].map(mapDriver), "id");
    });
    await step("fuelBills", async () => upsert("petro_fuel_bills", (await petro.allFuelBills(billRange)).map(mapFuelBill), "id"));
    for (const kind of ["oil", "battery", "tire"] as ServiceKind[]) {
      await step(`serviceBills_${kind}`, async () => {
        const rows = await petro.all("company_services_bills", {
          order_by: "", order_type: "", search: "",
          belongs_to: kind === "oil" ? ["oil", "filter"] : [kind],
          dates: `${billDate(serviceRange.from)}-${billDate(serviceRange.to)}`,
        });
        return upsert("petro_service_bills", rows.map((r) => mapServiceBill(r as Record<string, unknown>, kind)), "id");
      });
    }
    await step("washingBills", async () => {
      const rows = await petro.all("washing_bill", { order_by: "", order_type: "", search: "", dates: `${billDate(serviceRange.from)}-${billDate(serviceRange.to)}` });
      return upsert("petro_washing_bills", rows.map((r) => mapWashingBill(r as Record<string, unknown>)), "id");
    });
    for (const ym of months) {
      await step(`odometer_${ym}`, async () => upsert("petro_odometer_report", (await petro.allOdometerReport(monthRange(ym))).map((r) => mapOdometer(r, ym)), "month,vehicle_id"));
      // Petro numbers ledger lines from the newest, so numbers shift daily: replace the whole month.
      await step(`ledger_${ym}`, async () => {
        const rows = ((await petro.ledger(monthRange(ym))).data ?? []).map((r) => mapLedger(r as unknown as Record<string, unknown>, ym));
        if (!rows.length) return 0;
        const { error } = await admin.from("petro_ledger").delete().eq("month", ym);
        if (error) throw new Error(`petro_ledger: ${error.message}`);
        return upsert("petro_ledger", rows, "month,num");
      });
    }
    await step("oilChangeDue", async () => upsert("petro_oil_change_due", (await petro.all("oil_change_due_report", {})).map((r) => mapOilDue(r as Record<string, unknown>)), "vehicle_id"));
  } catch (e) {
    if (e instanceof PetroAuthError) { details.error = "PETRO_TOKEN_EXPIRED"; return await finish(false, 401); }
    details.error = String((e as Error).message);
    return await finish(false, 500);
  }

  const failed = Object.values(details).some((v) => typeof v === "string" && v.startsWith("ERROR"));
  return await finish(!failed);
}

function billDate(d: string | Date): string {
  const s = typeof d === "string" ? d : d.toISOString().slice(0, 10);
  return s.slice(0, 10).replace(/-/g, "/");
}
