import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";

export type PetroStatus = { last_successful_sync: string | null; last_run_ok: boolean | null; token_expires_at: string | null };

export function usePetroStatus(enabled = true) {
  return useQuery({
    queryKey: ["petro", "status"],
    enabled,
    staleTime: 60000,
    queryFn: async (): Promise<PetroStatus | null> => {
      const { data, error } = await db.from("petro_status").select("*");
      if (error) throw error;
      return ((data as PetroStatus[] | null) ?? [])[0] ?? null;
    },
  });
}

/** Milliseconds until the PetroApp login seen by the extension expires, or null when it is more than two days away / unknown. */
export function petroLoginWarning(expiresAt: string | null | undefined, now = Date.now()): number | null {
  if (!expiresAt) return null;
  const left = new Date(expiresAt).getTime() - now;
  return Number.isFinite(left) && left <= 2 * 86400000 ? left : null;
}

const text = (left: number, at: string) => (left <= 0 ? "انتهى دخول بترو" : `دخول بترو ينتهي ${fmtDateTime(at)}`);

export function PetroLoginAlert() {
  const v = usePetroStatus().data;
  const left = petroLoginWarning(v?.token_expires_at);
  if (left === null || !v?.token_expires_at) return null;
  return (
    <div role="alert" className="mb-4 flex min-w-0 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <TriangleAlert className="size-4 shrink-0" />
      <span className="min-w-0">{text(left, v.token_expires_at)} — افتح بترو وسجّل دخول.</span>
    </div>
  );
}

/** Compact header notice for staff who use the PetroApp page. */
export function PetroLoginChip({ enabled }: { enabled: boolean }) {
  const v = usePetroStatus(enabled).data;
  const left = petroLoginWarning(v?.token_expires_at);
  if (!enabled || left === null) return null;
  return (
    <Link to="/petro" title="افتح بترو وسجّل دخول" className="flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
      <TriangleAlert className="size-3.5 shrink-0" />
      <span className="hidden sm:inline">{left <= 0 ? "انتهى دخول بترو" : "دخول بترو ينتهي قريبًا"}</span>
    </Link>
  );
}
