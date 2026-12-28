import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { PageHead } from "../../components/dash/DashLayout";
import { PageLoader } from "../../components/ui";
import { api, errorText } from "../../lib/api";
import { PAYMENT_METHODS } from "../../lib/format";

const TEXT = [
  ["site_name", "Site name"], ["tagline", "Hero headline (comma splits the red part)"], ["tagline_bn", "Bangla tagline"],
  ["hotline", "Hotline"], ["support_email", "Support email"], ["office_address", "Office address"],
  ["facebook_url", "Facebook URL"], ["instagram_url", "Instagram URL"],
];
const MONEY = [
  ["min_order", "Minimum order (৳)"], ["platform_fee", "Platform fee (৳)"], ["surge_fee", "Rain / peak surge fee (৳, 0 = off)"],
  ["free_delivery_over", "Free delivery over (৳, empty = off)"], ["cod_limit", "Cash on delivery limit (৳)"],
  ["rider_base_pay", "Rider pay per delivery (৳)"], ["rider_per_km", "Rider pay per km (৳)"],
];

export default function SiteSettings() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin-settings"], queryFn: () => api.get("/admin/settings/").then((r) => r.data) });
  const [f, setF] = useState(null);
  useEffect(() => { if (data) setF(data); }, [data]);
  const save = useMutation({
    mutationFn: () => api.patch("/admin/settings/", { ...f, free_delivery_over: f.free_delivery_over === "" ? null : f.free_delivery_over }),
    onSuccess: () => { toast.success("Settings saved"); qc.invalidateQueries({ queryKey: ["site"] }); qc.invalidateQueries({ queryKey: ["admin-settings"] }); },
    onError: (e) => toast.error(errorText(e)),
  });
  if (isLoading || !f) return <PageLoader />;
  const methods = f.enabled_payment_methods || [];
  const toggleMethod = (id) => setF({ ...f, enabled_payment_methods: methods.includes(id) ? methods.filter((m) => m !== id) : [...methods, id] });

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <PageHead title="Website settings" sub="Content and rules used across the customer website"><button className="btn-brand h-11">Save changes</button></PageHead>
      <div className="flex flex-wrap gap-4">
        <section className="dash-card flex min-w-[300px] flex-1 flex-col gap-4">
          <h2 className="font-bold">Business</h2>
          <label className="flex items-start gap-3 rounded-2xl bg-cream p-4">
            <input type="checkbox" className="mt-1 h-5 w-5 accent-brand" checked={f.multi_branch} onChange={(e) => setF({ ...f, multi_branch: e.target.checked })} />
            <span><b>We have more than one branch</b><br /><span className="text-sm text-ink-muted">Shows the "Our branches" section and branch picker. Turn off for a single-kitchen business.</span></span>
          </label>
          {TEXT.map(([k, l]) => <label key={k} className="label">{l}<input className="input" value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
        </section>
        <section className="dash-card flex min-w-[300px] flex-1 flex-col gap-4">
          <h2 className="font-bold">Money &amp; delivery</h2>
          {MONEY.map(([k, l]) => <label key={k} className="label">{l}<input className="input" type="number" step="any" value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
          <h2 className="mt-2 font-bold">Payment methods shown at checkout</h2>
          <div className="flex flex-wrap gap-2">
            {PAYMENT_METHODS.map((m) => (
              <button type="button" key={m.id} onClick={() => toggleMethod(m.id)} aria-pressed={methods.includes(m.id)} className={`chip ${methods.includes(m.id) ? "chip-on" : ""}`}>{m.name}</button>
            ))}
          </div>
        </section>
      </div>
    </form>
  );
}
