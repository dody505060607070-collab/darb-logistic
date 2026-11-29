import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Owner/ops-only: pull one month of PetroApp archive into the mirror tables. */
export const petroBackfillMonth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: ok } = await (context as any).supabase.rpc("has_any_role", { _user_id: (context as any).userId, _roles: ["owner", "ops_manager"] });
    if (!ok) throw new Error("غير مصرح — الاستيراد للمدير العام ومدير التشغيل فقط");
    const [y, m] = data.month.split("-").map(Number) as [number, number];
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const { runPetroSync } = await import("./petro/sync.server");
    const r = await runPetroSync({ from: `${data.month}-01`, to: `${data.month}-${String(last).padStart(2, "0")}` });
    const fuel = (r.details as Record<string, unknown>)["fuelBills"];
    return { ok: r.ok, error: typeof (r.details as any).error === "string" ? String((r.details as any).error) : null, fuelBills: typeof fuel === "number" ? fuel : 0 };
  });

/** Staff: run the regular sync now. */
export const petroSyncNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: ok } = await (context as any).supabase.rpc("has_any_role", { _user_id: (context as any).userId, _roles: ["owner", "ops_manager", "fleet_supervisor", "accountant"] });
    if (!ok) throw new Error("غير مصرح");
    const { runPetroSync } = await import("./petro/sync.server");
    const r = await runPetroSync({});
    return { ok: r.ok, error: typeof (r.details as any).error === "string" ? String((r.details as any).error) : null };
  });
