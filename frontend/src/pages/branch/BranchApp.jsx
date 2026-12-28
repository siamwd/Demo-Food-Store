import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Route, Routes } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import DashLayout, { Kpi, PageHead } from "../../components/dash/DashLayout";
import { ResourceForm } from "../../components/dash/Resource";
import { PageLoader, Spinner, StatusBadge } from "../../components/ui";
import { api, errorText, list } from "../../lib/api";
import { dateTime, taka, timeOnly } from "../../lib/format";

export default function BranchApp() {
  const live = useQuery({ queryKey: ["branch-live"], refetchInterval: 8000, queryFn: () => api.get("/branch/orders/", { params: { live: 1 } }).then((r) => r.data) });
  const newCount = (live.data || []).filter((o) => o.status === "placed").length;
  return (
    <Routes>
      <Route element={<DashLayout badge="BRANCH" title="Branch" nav={[
        ["/branch", "Live orders", newCount], ["/branch/menu", "Menu & availability"], ["/branch/history", "Order history"],
        ["/branch/report", "Sales report"], ["/branch/profile", "Branch profile"],
      ]} />}>
        <Route index element={<LiveOrders live={live} />} />
        <Route path="menu" element={<MenuAvailability />} />
        <Route path="history" element={<History />} />
        <Route path="report" element={<Report />} />
        <Route path="profile" element={<BranchProfile />} />
      </Route>
    </Routes>
  );
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.frequency.value = 880; g.gain.value = 0.08;
    o.start(); o.stop(ctx.currentTime + 0.25);
  } catch { /* audio not allowed until the user interacts */ }
}

function LiveOrders({ live }) {
  const qc = useQueryClient();
  const seen = useRef(null);
  const orders = live.data || [];
  const profile = useQuery({ queryKey: ["branch-profile"], queryFn: () => api.get("/branch/profile/").then((r) => r.data) });

  useEffect(() => {
    const ids = new Set(orders.filter((o) => o.status === "placed").map((o) => o.code));
    if (seen.current && [...ids].some((c) => !seen.current.has(c))) { beep(); toast.success("New order received!"); }
    seen.current = ids;
  }, [orders]);

  const move = useMutation({
    mutationFn: ({ code, status, note }) => api.post(`/branch/orders/${code}/status/`, { status, note }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["branch-live"] }),
    onError: (e) => toast.error(errorText(e)),
  });
  const pause = useMutation({
    mutationFn: (is_paused) => api.patch("/branch/profile/", { is_paused }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["branch-profile"] }),
  });
  const reject = (code) => {
    const note = window.prompt("Reason for rejecting (the customer will see this):", "Item not available");
    if (note !== null) move.mutate({ code, status: "rejected", note });
  };

  const cols = [
    ["New", "placed", "bg-brand"],
    ["Preparing", ["accepted", "preparing"], "bg-amber"],
    ["Ready / with rider", ["ready", "picked_up"], "bg-ok"],
  ];
  const paused = profile.data?.is_paused;
  if (live.isLoading) return <PageLoader />;
  return (
    <>
      <PageHead title={profile.data?.name || "Live orders"} sub={`${orders.length} active orders · refreshes every 8 seconds`}>
        <button onClick={() => pause.mutate(!paused)} className={`btn h-11 rounded-full text-white ${paused ? "bg-ink-muted" : "bg-ok"}`}>
          {paused ? "○ Paused — tap to open" : "● Open for orders"}
        </button>
      </PageHead>
      <div className="flex flex-wrap items-start gap-4">
        {cols.map(([title, st, color]) => {
          const list_ = orders.filter((o) => (Array.isArray(st) ? st.includes(o.status) : o.status === st));
          return (
            <section key={title} aria-label={title} className="flex min-h-[420px] min-w-[280px] flex-1 flex-col gap-3 rounded-[22px] bg-[#EEE9EF] p-3.5">
              <div className="flex justify-between px-1.5 py-1"><b>{title}</b><span className={`rounded-full px-2.5 text-xs font-bold leading-6 text-white ${color}`}>{list_.length}</span></div>
              <AnimatePresence>
                {list_.map((o) => (
                  <motion.article key={o.code} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                    className={`flex flex-col gap-2.5 rounded-2xl bg-white p-4 shadow-sm ${o.status === "placed" ? "ring-2 ring-brand" : ""}`}>
                    <div className="flex justify-between"><b>#{o.code}</b><span className="text-xs font-bold text-ink-muted">{timeOnly(o.created_at)}</span></div>
                    <ul className="text-sm leading-relaxed text-ink-soft">{o.items.map((i) => <li key={i.id}>{i.qty} × {i.name}{i.option && ` (${i.option})`}{i.note && <em className="text-brand"> — {i.note}</em>}</li>)}</ul>
                    <div className="flex justify-between text-[13px]"><span className="text-ink-muted">{o.payment_method_label} · {o.payment_status}</span><b>{taka(o.total)}</b></div>
                    <div className="flex items-center justify-between gap-2"><StatusBadge status={o.status} />{o.rider && <span className="text-xs text-ink-muted">Rider: {o.rider.name}</span>}</div>
                    {o.status === "placed" && (
                      <div className="flex gap-2">
                        <button className="btn-ghost h-11 flex-1" onClick={() => reject(o.code)}>Reject</button>
                        <button className="btn-brand h-11 flex-1" onClick={() => move.mutate({ code: o.code, status: "accepted" })}>Accept</button>
                      </div>
                    )}
                    {o.status === "accepted" && <button className="btn-ink h-11" onClick={() => move.mutate({ code: o.code, status: "preparing" })}>Start preparing</button>}
                    {o.status === "preparing" && <button className="btn-ink h-11" onClick={() => move.mutate({ code: o.code, status: "ready" })}>Mark food ready</button>}
                    {o.status === "ready" && !o.rider && <p className="text-xs font-semibold text-brand-dark">Waiting for a rider to be assigned</p>}
                  </motion.article>
                ))}
              </AnimatePresence>
              {!list_.length && <p className="py-8 text-center text-sm text-ink-muted">Nothing here</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}

const foodFields = (cats) => [
  { name: "name", label: "Name", required: true }, { name: "category", label: "Category", type: "select", required: true, options: cats },
  { name: "price", label: "Price (৳)", type: "number", required: true }, { name: "old_price", label: "Old price", type: "number" },
  { name: "prep_minutes", label: "Prep minutes", type: "number", default: 15 }, { name: "description", label: "Description", type: "textarea" },
  { name: "options", label: "Options (JSON)", type: "json", default: "[]", help: 'e.g. [{"name": "Large", "price": 120}]' },
  { name: "image", label: "Photo", type: "image" }, { name: "is_veg", label: "Vegetarian", type: "bool" },
];

function MenuAvailability() {
  const qc = useQueryClient();
  const [edit, setEdit] = useState(null);
  const [q, setQ] = useState("");
  const { data, isLoading } = useQuery({ queryKey: ["branch-menu"], queryFn: () => api.get("/branch/menu/").then((r) => r.data) });
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api.get("/categories/").then((r) => r.data) });
  const patch = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/branch/menu/${id}/`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["branch-menu"] }),
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/branch/menu/${id}/`),
    onSuccess: () => { toast.success("Removed from this branch's menu"); qc.invalidateQueries({ queryKey: ["branch-menu"] }); },
  });
  const cfg = { title: "Food", singular: "food item", endpoint: "/branch/foods/", fields: foodFields((cats.data || []).map((c) => [c.id, c.name])), onSaved: () => qc.invalidateQueries({ queryKey: ["branch-menu"] }) };
  if (isLoading) return <PageLoader />;
  const rows = data.filter((m) => m.food.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHead title="Menu & availability" sub="Switch items off when they run out. Changes show on the website instantly.">
        <input aria-label="Search menu" className="h-11 rounded-xl border border-[#ECE6EE] bg-white px-3 text-sm" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-brand h-11" onClick={() => setEdit({})}>+ Add food</button>
      </PageHead>
      <div className="dash-card overflow-x-auto p-2">
        <table className="table min-w-[680px]">
          <thead><tr><th scope="col">Item</th><th scope="col">Category</th><th scope="col">Price</th><th scope="col">Branch price</th><th scope="col">Available</th><th scope="col">Actions</th></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="font-semibold">{m.food.name}</td><td>{m.food.category_name}</td><td>{taka(m.food.price)}</td>
                <td><input aria-label={`Branch price for ${m.food.name}`} type="number" placeholder="Same" defaultValue={m.price_override ?? ""} className="h-10 w-24 rounded-lg border border-[#E9D9D2] px-2"
                  onBlur={(e) => { const v = e.target.value === "" ? null : e.target.value; if (String(v) !== String(m.price_override)) patch.mutate({ id: m.id, price_override: v }); }} /></td>
                <td>
                  <button role="switch" aria-checked={m.is_available} aria-label={`${m.food.name} available`} onClick={() => patch.mutate({ id: m.id, is_available: !m.is_available })}
                    className={`relative h-7 w-12 rounded-full transition ${m.is_available ? "bg-ok" : "bg-[#D8D1DB]"}`}>
                    <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${m.is_available ? "left-6" : "left-1"}`} />
                  </button>
                </td>
                <td className="whitespace-nowrap text-sm font-bold">
                  <button onClick={() => setEdit(m.food)}>Edit</button> · <button className="text-brand" onClick={() => window.confirm("Remove from this branch's menu?") && remove.mutate(m.id)}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ResourceForm cfg={cfg} row={edit} onClose={() => setEdit(null)} />
    </>
  );
}

function History() {
  const [days, setDays] = useState(7);
  const { data, isLoading } = useQuery({ queryKey: ["branch-history", days], queryFn: () => api.get("/branch/orders/", { params: { days } }).then((r) => list(r.data)) });
  return (
    <>
      <PageHead title="Order history">
        <select aria-label="Range" value={days} onChange={(e) => setDays(+e.target.value)} className="h-11 rounded-xl border border-[#ECE6EE] bg-white px-3 font-semibold">
          {[1, 7, 30, 90].map((d) => <option key={d} value={d}>Last {d} day{d > 1 && "s"}</option>)}
        </select>
      </PageHead>
      <div className="dash-card overflow-x-auto p-2">
        {isLoading ? <div className="p-10 text-center"><Spinner /></div> : (
          <table className="table min-w-[640px]">
            <thead><tr><th scope="col">Order</th><th scope="col">Time</th><th scope="col">Items</th><th scope="col">Total</th><th scope="col">Status</th></tr></thead>
            <tbody>{data.map((o) => (
              <tr key={o.code}><td className="font-bold">#{o.code}</td><td>{dateTime(o.created_at)}</td><td className="max-w-xs truncate">{o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</td><td>{taka(o.total)}</td><td><StatusBadge status={o.status} /></td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}

function Report() {
  const [days, setDays] = useState(7);
  const { data, isLoading } = useQuery({ queryKey: ["branch-report", days], queryFn: () => api.get("/branch/report/", { params: { days } }).then((r) => r.data) });
  if (isLoading) return <PageLoader />;
  const chart = data.by_day.map((d) => ({ day: new Date(d.day).toLocaleDateString("en-GB", { day: "numeric", month: "short" }), revenue: Number(d.revenue) }));
  return (
    <>
      <PageHead title="Sales report" sub={data.branch.name}>
        <select aria-label="Range" value={days} onChange={(e) => setDays(+e.target.value)} className="h-11 rounded-xl border border-[#ECE6EE] bg-white px-3 font-semibold">
          {[7, 30, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}
        </select>
      </PageHead>
      <div className="mb-4 flex flex-wrap gap-4">
        <Kpi label="Today" value={taka(data.today.revenue)} note={`${data.today.orders} orders`} />
        <Kpi label={`Revenue · ${days} days`} value={taka(data.revenue)} note={`${data.orders} delivered orders`} />
        <Kpi label="Average order" value={taka(data.avg_order)} />
      </div>
      <div className="flex flex-wrap gap-4">
        <section className="dash-card min-w-0 flex-[2_1_480px]">
          <h2 className="mb-3 font-bold">Daily revenue</h2>
          <div className="h-[260px]"><ResponsiveContainer><BarChart data={chart} margin={{ left: -10 }}>
            <CartesianGrid vertical={false} stroke="#F0EBF1" /><XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
            <YAxis tickLine={false} axisLine={false} fontSize={12} /><Tooltip formatter={(v) => taka(v)} cursor={{ fill: "#FFF1F4" }} />
            <Bar dataKey="revenue" fill="#D61F45" radius={[6, 6, 0, 0]} />
          </BarChart></ResponsiveContainer></div>
        </section>
        <section className="dash-card min-w-[280px] flex-1">
          <h2 className="mb-2 font-bold">Best sellers</h2>
          <table className="table"><tbody>{data.top_items.map((t) => <tr key={t.name}><td>{t.name}</td><td className="text-right font-bold">{t.units} sold</td></tr>)}</tbody></table>
        </section>
      </div>
    </>
  );
}

function BranchProfile() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["branch-profile"], queryFn: () => api.get("/branch/profile/").then((r) => r.data) });
  const [f, setF] = useState(null);
  useEffect(() => { if (data) setF({ phone: data.phone, opens_at: data.opens_at.slice(0, 5), closes_at: data.closes_at.slice(0, 5), avg_prep_minutes: data.avg_prep_minutes }); }, [data]);
  const save = useMutation({
    mutationFn: () => api.patch("/branch/profile/", f),
    onSuccess: () => { toast.success("Saved"); qc.invalidateQueries({ queryKey: ["branch-profile"] }); },
    onError: (e) => toast.error(errorText(e)),
  });
  if (isLoading || !f) return <PageLoader />;
  return (
    <>
      <PageHead title="Branch profile" sub={`${data.name} · ${data.address}`} />
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="dash-card flex max-w-xl flex-col gap-4">
        <label className="label">Phone<input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <div className="flex gap-3">
          <label className="label flex-1">Opens at<input type="time" className="input" value={f.opens_at} onChange={(e) => setF({ ...f, opens_at: e.target.value })} /></label>
          <label className="label flex-1">Closes at<input type="time" className="input" value={f.closes_at} onChange={(e) => setF({ ...f, closes_at: e.target.value })} /></label>
        </div>
        <label className="label">Average preparation time (minutes)<input type="number" className="input" value={f.avg_prep_minutes} onChange={(e) => setF({ ...f, avg_prep_minutes: e.target.value })} /></label>
        <p className="text-sm text-ink-muted">Name, address, delivery radius and map location are managed by the admin.</p>
        <button className="btn-brand self-start">Save</button>
      </form>
    </>
  );
}
