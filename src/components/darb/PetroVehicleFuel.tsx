import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Fuel } from "lucide-react";
import { DataTable, Panel } from "@/components/darb/ui";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { arPlateKey } from "@/lib/petro/ingest";
import { fmtDateTime, fmtNum, fmtSAR } from "@/lib/format";

type R = Record<string, any>;
const PETRO_ROLES = ["owner", "ops_manager", "fleet_supervisor", "accountant", "maintenance"] as const;

/** PetroApp vehicle id → Darb asset, matched by normalized Arabic plate. */
export function usePetroAssetLinks(enabled = true) {
  return useQuery({
    queryKey: ["petro", "links"],
    enabled,
    staleTime: 5 * 60000,
    queryFn: async () => {
      const [pv, as] = await Promise.all([
        db.from("petro_vehicles").select("id,plate_ar"),
        db.from("assets").select("id,code,plate").not("plate", "is", null),
      ]);
      if (pv.error) throw pv.error;
      if (as.error) throw as.error;
      const byKey = new Map<string, R>();
      for (const a of (as.data as R[]) ?? []) { const k = arPlateKey(a.plate); if (k) byKey.set(k, a); }
      const links = new Map<number, R>();
      for (const v of (pv.data as R[]) ?? []) { const a = byKey.get(arPlateKey(v.plate_ar)); if (a) links.set(Number(v.id), a); }
      return links;
    },
  });
}

export function PetroAssetLink({ vehicleId }: { vehicleId: unknown }) {
  const a = usePetroAssetLinks().data?.get(Number(vehicleId));
  if (!a) return <span className="text-muted-foreground">غير مربوطة</span>;
  return <Link to="/fleet/$id" params={{ id: a.id }} className="num font-semibold text-primary underline">{a.code}</Link>;
}

/** Fuel bills from PetroApp for one Darb vehicle (last 60 days). Read-only. */
export function PetroVehicleFuel({ assetId }: { assetId: string }) {
  const { can } = useAuth();
  const allowed = can(...PETRO_ROLES);
  const links = usePetroAssetLinks(allowed);
  const vehicleId = useMemo(() => { for (const [vid, a] of links.data ?? []) if (a.id === assetId) return vid; return null; }, [links.data, assetId]);
  const since = new Date(Date.now() - 60 * 86400000).toISOString();
  const bills = useQuery({
    queryKey: ["petro", "asset-fuel", vehicleId],
    enabled: allowed && vehicleId != null,
    queryFn: async () => {
      const { data, error } = await db.from("petro_fuel_bills").select("id,billed_at,driver_name,fuel_type,liters,cost_inc_vat,station,odometer").eq("vehicle_id", vehicleId!).gte("billed_at", since).order("billed_at", { ascending: false }).limit(300);
      if (error) throw error;
      return (data as R[]) ?? [];
    },
  });
  if (!allowed) return null;
  const t = (bills.data ?? []).reduce((s, r) => ({ l: s.l + Number(r.liters || 0), c: s.c + Number(r.cost_inc_vat || 0) }), { l: 0, c: 0 });
  const title = vehicleId == null ? "وقود بترو" : `وقود بترو (آخر 60 يومًا): ${fmtNum(t.l, 1)} لتر — ${fmtSAR(t.c)}`;
  return (
    <Panel title={title} icon={<Fuel />} className="mt-5">
      {links.isLoading ? <p className="text-sm text-muted-foreground">جارٍ التحميل…</p>
        : links.error ? <p className="text-sm text-destructive">تعذر تحميل بيانات بترو.</p>
        : vehicleId == null ? <p className="text-sm text-muted-foreground">هذه المركبة غير موجودة في بترو باللوحة نفسها.</p>
        : <DataTable rows={bills.data} loading={bills.isLoading} error={bills.error} pageSize={10}
            cols={[
              { key: "billed_at", label: "التاريخ", render: (r) => fmtDateTime(r.billed_at) },
              { key: "driver_name", label: "السائق" },
              { key: "liters", label: "لتر", render: (r) => fmtNum(r.liters, 2) },
              { key: "cost_inc_vat", label: "التكلفة شامل الضريبة", render: (r) => fmtSAR(r.cost_inc_vat) },
              { key: "odometer", label: "العداد", render: (r) => fmtNum(r.odometer) },
              { key: "station", label: "المحطة" },
            ]} />}
    </Panel>
  );
}
