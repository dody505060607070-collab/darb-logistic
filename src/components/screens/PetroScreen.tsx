import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Fuel } from "lucide-react";
import { PetroLoginAlert, usePetroStatus } from "@/components/darb/PetroLoginAlert";
import { PetroAssetLink } from "@/components/darb/PetroVehicleFuel";
import { AppShell } from "@/components/darb/AppShell";
import { Badge, DataTable, Kpi, PageHeader, Panel, type Col } from "@/components/darb/ui";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { fmtDateTime, fmtNum, fmtSAR } from "@/lib/format";

type R = Record<string, any>;
const ym = (d: Date) => d.toISOString().slice(0, 7);
const q = (key: unknown[], fn: () => Promise<R[]>) => ({ queryKey: ["petro", ...key], queryFn: fn });
async function rows(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<R[]> { const { data, error } = await p; if (error) throw error; return (data as R[]) ?? []; }

export function PetroStatusBadge() {
  const v = usePetroStatus().data;
  if (!v || !v.last_successful_sync) return <Badge tone="neutral">بترو: لم يتم الربط</Badge>;
  const fresh = Date.now() - new Date(v.last_successful_sync).getTime() < 6 * 3600000;
  if (v.last_run_ok === false) return <Badge tone="danger">آخر إرسال من بترو لم يُحفظ كاملًا</Badge>;
  return fresh ? <Badge tone="success">بترو متصل</Badge> : <Badge tone="warning">آخر مزامنة بترو قديمة</Badge>;
}

function PetroPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const admin = can("owner") || can("ops_manager");
  const [from, setFrom] = useState(new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [month, setMonth] = useState(ym(new Date()));
  const [kind, setKind] = useState("");

  const bal = useQuery(q(["bal"], () => rows(db.from("petro_balances").select("*").order("captured_at", { ascending: false }).limit(1))));
  const fuel = useQuery(q(["fuel", from, to], () => rows(db.from("petro_fuel_bills_v").select("id,vehicle_id,billed_at,plate_ar,plate_en,branch,driver_name,fuel_type,liters,cost_inc_vat,station,odometer").gte("billed_at", from).lte("billed_at", `${to}T23:59:59`).order("billed_at", { ascending: false }).limit(2000))));
  const odo = useQuery(q(["odo", month], () => rows(db.from("petro_odometer_report").select("*").eq("month", month))));
  const oil = useQuery(q(["oil"], () => rows(db.from("petro_oil_change_due").select("*").order("remaining_km"))));
  const svc = useQuery(q(["svc", kind], () => { let x = db.from("petro_service_bills").select("*").order("created_at_petro", { ascending: false }).limit(1000); if (kind) x = x.eq("kind", kind); return rows(x); }));
  const wash = useQuery(q(["wash"], () => rows(db.from("petro_washing_bills").select("*").order("created_at_petro", { ascending: false }).limit(1000))));
  const ledger = useQuery(q(["ledger", month], () => rows(db.from("petro_ledger").select("*").eq("month", month).order("num"))));

  useEffect(() => {
    const ch = supabase.channel("petro-fuel").on("postgres_changes", { event: "*", schema: "public", table: "petro_fuel_bills" }, () => qc.invalidateQueries({ queryKey: ["petro", "fuel"] })).subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [qc]);

  const totals = useMemo(() => (fuel.data ?? []).reduce((a, r) => ({ l: a.l + Number(r.liters || 0), c: a.c + Number(r.cost_inc_vat || 0) }), { l: 0, c: 0 }), [fuel.data]);
  const b = bal.data?.[0];

  const fuelCols: Col<R>[] = [
    { key: "billed_at", label: "التاريخ", render: (r) => fmtDateTime(r.billed_at) },
    { key: "plate_ar", label: "اللوحة", render: (r) => r.plate_ar || r.plate_en || "—" },
    { key: "vehicle_id", label: "مركبة درب", render: (r) => <PetroAssetLink vehicleId={r.vehicle_id} /> },
    { key: "branch", label: "الفرع" }, { key: "driver_name", label: "السائق" }, { key: "fuel_type", label: "الوقود" },
    { key: "liters", label: "لتر", render: (r) => fmtNum(r.liters, 2) },
    { key: "cost_inc_vat", label: "التكلفة شامل الضريبة", render: (r) => fmtSAR(r.cost_inc_vat) },
    { key: "station", label: "المحطة" },
  ];
  return (
    <div dir="rtl">
      <PageHeader title="الوقود والصيانة (بترو)" icon={<Fuel />} subtitle="نسخة للقراءة فقط من لوحة بترو، تصل من إضافة المتصفح؛ لا تُعتمد أي مصروفات تلقائيًا."
        actions={<PetroStatusBadge />} />
      <PetroLoginAlert />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="إجمالي الرصيد" value={b ? fmtSAR(b.total_balance) : "لم يتم الربط"} />
        <Kpi label="رصيد الوقود" value={b ? fmtSAR(b.petrol_balance) : "—"} />
        <Kpi label="رصيد الغسيل" value={b ? fmtSAR(b.washing_balance) : "—"} />
        <Kpi label="رصيد الصيانة" value={b ? fmtSAR(b.service_balance) : "—"} />
      </div>
      <Tabs defaultValue="fuel">
        <TabsList className="flex-wrap"><TabsTrigger value="fuel">فواتير الوقود</TabsTrigger><TabsTrigger value="odo">تقرير العدّاد</TabsTrigger><TabsTrigger value="oil">تغيير الزيت</TabsTrigger><TabsTrigger value="svc">الصيانة</TabsTrigger><TabsTrigger value="wash">الغسيل</TabsTrigger><TabsTrigger value="ledger">كشف الحساب</TabsTrigger>{admin && <TabsTrigger value="import">طريقة التحديث</TabsTrigger>}</TabsList>
        <TabsContent value="fuel"><Panel title={`إجمالي: ${fmtNum(totals.l, 1)} لتر — ${fmtSAR(totals.c)}`}>
          <DataTable rows={fuel.data} loading={fuel.isLoading} error={fuel.error} cols={fuelCols} searchKeys={["plate_ar", "plate_en", "driver_name", "branch"]} pageSize={25}
            filters={<div className="flex gap-2"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="من" /><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="إلى" /></div>} />
        </Panel></TabsContent>
        <TabsContent value="odo"><Panel><DataTable rows={odo.data} loading={odo.isLoading} error={odo.error} searchKeys={["plate_en", "branch"]}
          filters={<Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="الشهر" />}
          cols={[{ key: "vehicle_id", label: "مركبة درب", render: (r) => <PetroAssetLink vehicleId={r.vehicle_id} /> }, { key: "plate_en", label: "اللوحة" }, { key: "branch", label: "الفرع" }, { key: "mileage", label: "المسافة كم", render: (r) => fmtNum(r.mileage) }, { key: "liters", label: "لتر", render: (r) => fmtNum(r.liters, 1) }, { key: "km_per_liter", label: "كم/لتر", render: (r) => fmtNum(r.km_per_liter, 2) }, { key: "consumption_ratio", label: "نسبة الاستهلاك" }, { key: "diff", label: "الفرق", render: (r) => <span className={r.diff_color === "red" ? "font-bold text-destructive" : ""}>{r.diff ?? "—"}</span> }]} /></Panel></TabsContent>
        <TabsContent value="oil"><Panel><DataTable rows={oil.data} loading={oil.isLoading} error={oil.error} searchKeys={["plate_ar", "plate_en"]}
          cols={[{ key: "vehicle_id", label: "مركبة درب", render: (r) => <PetroAssetLink vehicleId={r.vehicle_id} /> }, { key: "plate_ar", label: "اللوحة" }, { key: "current_odometer", label: "العداد الحالي", render: (r) => fmtNum(r.current_odometer) }, { key: "should_change_at", label: "يُغيَّر عند", render: (r) => fmtNum(r.should_change_at) }, { key: "remaining_km", label: "المتبقي كم", render: (r) => <span className={Number(r.remaining_km) < 0 ? "font-bold text-destructive" : ""}>{fmtNum(r.remaining_km)}</span> }, { key: "last_change_date", label: "آخر تغيير" }]} /></Panel></TabsContent>
        <TabsContent value="svc"><Panel><DataTable rows={svc.data} loading={svc.isLoading} error={svc.error} searchKeys={["plate_ar", "service_center"]}
          filters={<select className="rounded-md border bg-background px-2 py-1 text-sm" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="النوع"><option value="">الكل</option><option value="oil">زيت</option><option value="battery">بطارية</option><option value="tire">إطارات</option></select>}
          cols={[{ key: "created_at_petro", label: "التاريخ", render: (r) => fmtDateTime(r.created_at_petro) }, { key: "kind", label: "النوع" }, { key: "plate_ar", label: "اللوحة" }, { key: "vehicle_id", label: "مركبة درب", render: (r) => <PetroAssetLink vehicleId={r.vehicle_id} /> },  { key: "service_center", label: "المركز" }, { key: "cost_inc_vat", label: "التكلفة", render: (r) => fmtSAR(r.cost_inc_vat) }]} /></Panel></TabsContent>
        <TabsContent value="wash"><Panel><DataTable rows={wash.data} loading={wash.isLoading} error={wash.error} searchKeys={["plate_ar", "washing_center"]}
          cols={[{ key: "created_at_petro", label: "التاريخ", render: (r) => fmtDateTime(r.created_at_petro) }, { key: "plate_ar", label: "اللوحة" }, { key: "vehicle_id", label: "مركبة درب", render: (r) => <PetroAssetLink vehicleId={r.vehicle_id} /> }, { key: "washing_center", label: "المغسلة" }, { key: "washing_type", label: "النوع" }, { key: "cost_inc_vat", label: "التكلفة", render: (r) => fmtSAR(r.cost_inc_vat) }]} /></Panel></TabsContent>
        <TabsContent value="ledger"><Panel><DataTable rows={ledger.data} loading={ledger.isLoading} error={ledger.error} pageSize={50}
          filters={<Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="الشهر" />}
          cols={[{ key: "entry_date", label: "التاريخ" }, { key: "statement", label: "البيان" }, { key: "debit", label: "مدين", render: (r) => fmtSAR(r.debit) }, { key: "credit", label: "دائن", render: (r) => fmtSAR(r.credit) }, { key: "balance", label: "الرصيد", render: (r) => fmtSAR(r.balance) }]} /></Panel></TabsContent>
        {admin && <TabsContent value="import"><Panel title="كيف تصل بيانات بترو؟">
          <ol className="list-decimal space-y-1 pe-5 text-sm leading-7">
            <li>على الكمبيوتر الذي عليه إضافة درب، افتح app.petroapp.com.sa وسجّل دخولك مع كود التحقق.</li>
            <li>الإضافة تقرأ البيانات من بترو داخل متصفحك وترسلها إلى هنا تلقائيًا.</li>
            <li>لاستيراد شهور قديمة استخدم خيار الأرشيف داخل الإضافة نفسها.</li>
          </ol>
          <p className="mt-3 text-sm text-muted-foreground">الموقع لا يتصل ببترو ولا يحفظ بيانات دخولك.</p>
        </Panel></TabsContent>}
      </Tabs>
    </div>
  );
}

export default () => <AppShell><PetroPage /></AppShell>;
