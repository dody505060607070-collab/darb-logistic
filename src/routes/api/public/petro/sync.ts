import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Scheduled every 10 minutes. Read-only mirror of the company's PetroApp dashboard.
export const Route = createFileRoute("/api/public/petro/sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { runPetroSync } = await import("@/lib/petro/sync.server");
        const r = await runPetroSync({});
        return Response.json({ ok: r.ok }, { status: r.ok ? 200 : r.status });
      },
    },
  },
});
