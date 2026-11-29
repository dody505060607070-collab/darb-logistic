import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-petro-sync-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => Response.json(b, { status, headers: cors });

// Receives a fresh PetroApp dashboard token from the owner's Chrome extension (shared secret header).
export const Route = createFileRoute("/api/public/petro/token")({
  server: {
    handlers: {
      OPTIONS: async () => new Response("ok", { headers: cors }),
      POST: async ({ request }) => {
        const { safeEqual, jwtExp, adminClient } = await import("@/lib/petro/auth.server");
        const secret = process.env["PETRO_SYNC_SECRET"] ?? "";
        if (!safeEqual(request.headers.get("x-petro-sync-secret") ?? "", secret)) return json({ ok: false, error: "bad secret" }, 401);
        const parsed = z.object({ token: z.string().min(20).max(4000) }).safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json({ ok: false, error: "missing token" }, 400);
        const token = parsed.data.token.replace(/^Bearer\s+/i, "").trim();
        const exp = jwtExp(token);
        if (!exp) return json({ ok: false, error: "malformed token" }, 400);
        if (exp * 1000 < Date.now()) return json({ ok: false, error: "token already expired" }, 400);
        const { PetroClient, PetroAuthError } = await import("@/lib/petro/client.server");
        try { await new PetroClient({ token }).dashboard(); }
        catch (e) {
          if (e instanceof PetroAuthError) return json({ ok: false, error: "Petro rejected this token" }, 400);
          return json({ ok: false, error: "Could not reach Petro" }, 502);
        }
        const admin = await adminClient();
        const { data: cur } = await admin.from("petro_settings").select("token").eq("id", 1).maybeSingle();
        const changed = (cur as { token?: string } | null)?.token !== token;
        if (changed) {
          const { error } = await admin.from("petro_settings").upsert({ id: 1, token, expires_at: new Date(exp * 1000).toISOString(), updated_at: new Date().toISOString(), updated_by: "chrome-extension" });
          if (error) return json({ ok: false, error: "save failed" }, 500);
          const { runPetroSync } = await import("@/lib/petro/sync.server");
          await runPetroSync({}).catch((e) => console.error("petro sync after token failed", e));
        }
        return json({ ok: true, changed, expiresAt: new Date(exp * 1000).toISOString() });
      },
    },
  },
});
