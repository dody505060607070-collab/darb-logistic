import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-petro-sync-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => Response.json(b, { status, headers: cors });

const Body = z.object({
  secret: z.string().max(500).optional(),
  token_exp: z.number().int().positive().nullable().optional(),
  synced_at: z.string().max(40).nullable().optional(),
  mode: z.string().max(40).nullable().optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/).nullable().optional(),
  data: z.record(z.string(), z.unknown()).default({}),
});

// The PetroApp browser extension reads PetroApp in the user's browser and pushes ready rows here.
// This server never contacts PetroApp and never stores the PetroApp token; it only checks the shared secret and saves rows.
export const Route = createFileRoute("/api/public/petro/sync")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      POST: async ({ request }) => {
        const { safeEqual, cleanRows, PETRO_TABLES } = await import("@/lib/petro/ingest");
        const expected = process.env["PETRO_SYNC_SECRET"] ?? "";
        const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        const given = request.headers.get("x-petro-sync-secret") || (typeof raw?.["secret"] === "string" ? String(raw["secret"]) : "");
        if (!safeEqual(given, expected)) return json({ ok: false, error: "unauthorized" }, 401);
        const parsed = Body.safeParse(raw);
        if (!parsed.success) return json({ ok: false, error: "invalid body" }, 400);
        const body = parsed.data;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const admin = supabaseAdmin as any;
        const syncedAt = new Date().toISOString();
        const details: Record<string, unknown> = { trigger: "extension", mode: body.mode ?? null, month: body.month ?? null, extensionSyncedAt: body.synced_at ?? null };
        const { data: run } = await admin.from("petro_sync_runs").insert({ details }).select("id").single();

        if (body.token_exp) {
          details["tokenExpiresAt"] = new Date(body.token_exp * 1000).toISOString();
          await admin.from("petro_settings").upsert({ id: 1, token: null, expires_at: details["tokenExpiresAt"], updated_at: syncedAt, updated_by: "chrome-extension" });
        }

        let ok = true;
        let total = 0;
        for (const key of Object.keys(PETRO_TABLES)) {
          const spec = PETRO_TABLES[key]!;
          const rows = cleanRows(key, body.data[key], syncedAt);
          if (!rows.length) continue;
          try {
            if (key === "balances") {
              const { error } = await admin.from(spec.table).insert(rows.slice(0, 1));
              if (error) throw error;
              details[key] = 1;
            } else {
              if (key === "ledger") {
                // PetroApp renumbers ledger lines daily: replace each month that arrived.
                for (const m of [...new Set(rows.map((r) => String(r["month"])))]) {
                  const { error } = await admin.from(spec.table).delete().eq("month", m);
                  if (error) throw error;
                }
              }
              for (let i = 0; i < rows.length; i += 500) {
                const { error } = await admin.from(spec.table).upsert(rows.slice(i, i + 500), { onConflict: spec.onConflict! });
                if (error) throw error;
              }
              details[key] = rows.length;
            }
            total += Number(details[key]);
          } catch (e) {
            ok = false;
            details[key] = `ERROR: ${(e as { message?: string }).message ?? "save failed"}`;
            console.error("petro sync save failed", spec.table, (e as { message?: string }).message);
          }
        }
        details["rows"] = total;
        await admin.from("petro_sync_runs").update({ finished_at: new Date().toISOString(), ok, details }).eq("id", run?.id);
        return ok ? json({ ok: true, rows: total }) : json({ ok: false, error: "بعض البيانات لم تُحفظ", rows: total }, 500);
      },
    },
  },
});
