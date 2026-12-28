import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Kpi, PageHead } from "../../components/dash/DashLayout";
import { PageLoader } from "../../components/ui";
import { api } from "../../lib/api";
import { PAYMENT_METHODS, taka } from "../../lib/format";

const change = (v) => (v == null ? "No earlier data" : `${v >= 0 ? "▲" : "▼"} ${Math.abs(v)}% vs previous`);

export default function Overview() {
  const [days, setDays] = useState(14);
  const { data, isLoading } = useQuery({ queryKey: ["overview", days], queryFn: () => api.get("/admin/overview/", { params: { days } }).then((r) => r.data), refetchInterval: 60000 });
  if (isLoading) return <PageLoader />;
  const k = data.kpis;
  const totalMethods = data.payment_methods.reduce((s, m) => s + m.n, 0) || 1;
  const chart = data.sales_by_day.map((d) => ({ day: new Date(d.day).toLocaleDateString("en-GB", { day: "numeric", month: "short" }), revenue: Number(d.revenue), orders: d.orders }));

  return (
    <>
      <PageHead title="Dashboard overview" sub={`Last ${days} days`}>
        <select aria-label="Date range" value={days} onChange={(e) => setDays(+e.target.value)} className="h-11 rounded-xl border border-[#ECE6EE] bg-white px-3 font-semibold">
          {[7, 14, 30, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}
        </select>
      </PageHead>
      <div className="mb-4 flex flex-wrap gap-4">
        <Kpi label="Gross sales (delivered)" value={taka(k.gross_sales)} note={change(k.gross_sales_change)} tone={k.gross_sales_change >= 0 ? "up" : "down"} />
        <Kpi label="Orders" value={k.orders} note={change(k.orders_change)} tone={k.orders_change >= 0 ? "up" : "down"} />
        <Kpi label="Branches open now" value={`${k.branches_open} / ${k.branches_total}`} note={`${k.live_orders} live orders`} />
        <Kpi label="Avg. delivery time" value={k.avg_delivery_minutes ? `${k.avg_delivery_minutes} min` : "—"} note={`${k.new_customers} new customers`} />
      </div>
      {(k.refunds_pending > 0 || k.failed_payments > 0) && (
        <div className="mb-4 rounded-2xl bg-brand-tint p-4 text-sm font-semibold text-brand-dark">
          {k.refunds_pending > 0 && `${k.refunds_pending} refund(s) pending. `}{k.failed_payments > 0 && `${k.failed_payments} failed payment(s) in this period.`}
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-4">
        <section className="dash-card min-w-0 flex-[2_1_520px]">
          <h2 className="mb-3 font-bold">Sales analytics</h2>
          <div className="h-[260px]">
            <ResponsiveContainer>
              <BarChart data={chart} margin={{ left: -10 }}>
                <CartesianGrid vertical={false} stroke="#F0EBF1" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v, n) => (n === "revenue" ? taka(v) : v)} cursor={{ fill: "#FFF1F4" }} />
                <Bar dataKey="revenue" fill="#D61F45" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="dash-card flex min-w-[260px] flex-1 flex-col gap-3">
          <h2 className="font-bold">Payments by method</h2>
          {data.payment_methods.map((m) => {
            const pct = Math.round((m.n / totalMethods) * 100);
            const meta = PAYMENT_METHODS.find((x) => x.id === m.payment_method);
            return (
              <div key={m.payment_method} className="text-sm">
                <div className="flex justify-between"><span>{meta?.name || m.payment_method}</span><b>{pct}%</b></div>
                <div className="mt-1.5 h-2 rounded-full bg-[#F4EFF5]"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: meta?.color }} /></div>
              </div>
            );
          })}
        </section>
      </div>
      <div className="flex flex-wrap gap-4">
        <section className="dash-card min-w-[300px] flex-1">
          <h2 className="mb-2 font-bold">Branches</h2>
          <table className="table"><thead><tr><th scope="col">Branch</th><th scope="col">Orders</th><th scope="col">Revenue</th></tr></thead>
            <tbody>{data.branches.map((b) => <tr key={b.branch__name}><td>{b.branch__name}</td><td>{b.orders}</td><td>{taka(b.revenue)}</td></tr>)}</tbody></table>
        </section>
        <section className="dash-card min-w-[300px] flex-1">
          <h2 className="mb-2 font-bold">Best sellers</h2>
          <table className="table"><thead><tr><th scope="col">Dish</th><th scope="col">Units</th><th scope="col">Revenue</th></tr></thead>
            <tbody>{data.top_items.map((t) => <tr key={t.name}><td>{t.name}</td><td>{t.units}</td><td>{taka(t.revenue)}</td></tr>)}</tbody></table>
        </section>
      </div>
    </>
  );
}
