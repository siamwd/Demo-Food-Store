import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { directionsUrl } from "../../components/Maps";
import { Icon, PageLoader, StatusBadge } from "../../components/ui";
import { api, errorText } from "../../lib/api";
import { dateTime, taka } from "../../lib/format";
import { useAuth } from "../../store/auth";

const ACTION = {
  accepted: null, preparing: null,
  ready: { to: "picked_up", label: "Confirm pickup" },
  picked_up: { to: "delivered", label: "Mark as delivered", otp: true },
};

export default function RiderApp() {
  const [tab, setTab] = useState("orders");
  const qc = useQueryClient();
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const me = useQuery({ queryKey: ["rider-me"], queryFn: () => api.get("/rider/me/").then((r) => r.data) });
  const earn = useQuery({ queryKey: ["rider-earn"], queryFn: () => api.get("/rider/earnings/").then((r) => r.data), refetchInterval: 60000 });
  const online = me.data?.is_online;

  const setOnline = useMutation({
    mutationFn: (is_online) => api.patch("/rider/me/", { is_online }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rider-me"] }),
  });

  // Share live location every 20 seconds while online (used for auto-assignment and customer tracking).
  useEffect(() => {
    if (!online || !navigator.geolocation) return;
    let last = 0;
    const id = navigator.geolocation.watchPosition(
      (p) => {
        if (Date.now() - last < 20000) return;
        last = Date.now();
        api.patch("/rider/me/", { lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) }).catch(() => {});
      },
      () => toast.error("Turn on location so we can assign nearby orders."),
      { enableHighAccuracy: true }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [online]);

  if (me.isLoading) return <PageLoader />;
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F6F3F5]">
      <header className="flex items-center justify-between px-5 pb-3 pt-5">
        <div><div className="text-[13px] text-ink-muted">Hi, {user.first_name || "Rider"}</div><div className="text-[22px] font-extrabold">{{ orders: "Assigned orders", history: "Delivery history", earnings: "Earnings", profile: "Profile" }[tab]}</div></div>
        <button onClick={() => setOnline.mutate(!online)} className={`h-10 rounded-full px-4 text-[13px] font-bold text-white ${online ? "bg-ok" : "bg-ink-muted"}`}>
          {online ? "● Online" : "○ Offline"}
        </button>
      </header>
      <div className="mx-5 flex justify-between rounded-[20px] bg-ink px-5 py-4 text-white">
        <div><div className="text-xs text-[#CFC8D4]">Today's earnings</div><div className="text-[26px] font-extrabold">{taka(earn.data?.today.amount)}</div></div>
        <div className="text-right text-xs leading-relaxed text-[#CFC8D4]">{earn.data?.today.deliveries ?? 0} deliveries<br />Cash to deposit: <b className="text-white">{taka(earn.data?.unsettled_cash)}</b></div>
      </div>
      <main className="flex-1 overflow-y-auto px-5 pb-28 pt-4">
        {tab === "orders" && <Orders online={online} />}
        {tab === "history" && <History />}
        {tab === "earnings" && <Earnings data={earn.data} />}
        {tab === "profile" && (
          <div className="flex flex-col gap-3 rounded-2xl bg-white p-5">
            <b>{user.full_name}</b><span className="text-sm text-ink-muted">{user.email} · {user.phone}</span>
            <span className="text-sm">Vehicle: {me.data.vehicle} · {me.data.plate_number}</span>
            <span className="text-sm">Rating: ★ {Number(me.data.rating_avg).toFixed(1)}</span>
            <button className="btn-ghost mt-2" onClick={() => { logout(); nav("/login"); }}>Sign out</button>
          </div>
        )}
      </main>
      <nav className="fixed bottom-0 left-1/2 flex h-[76px] w-full max-w-md -translate-x-1/2 border-t border-[#ECE6EE] bg-white">
        {[["orders", "Orders", "box"], ["history", "History", "clock"], ["earnings", "Earnings", "chart"], ["profile", "Profile", "user"]].map(([id, label, icon]) => (
          <button key={id} onClick={() => setTab(id)} className={`flex flex-1 flex-col items-center gap-1 pt-2.5 text-[11px] font-bold ${tab === id ? "text-brand" : "text-[#8E8696]"}`}>
            <Icon name={icon} size={22} />{label}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Orders({ online }) {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["rider-orders"], queryFn: () => api.get("/rider/orders/").then((r) => r.data), refetchInterval: 10000 });
  const [otp, setOtp] = useState({});
  const act = useMutation({
    mutationFn: ({ code, status }) => api.post(`/rider/orders/${code}/status/`, { status, otp: otp[code] }),
    onSuccess: (_, v) => {
      toast.success(v.status === "delivered" ? "Delivered! Earnings added." : "Pickup confirmed");
      qc.invalidateQueries({ queryKey: ["rider-orders"] }); qc.invalidateQueries({ queryKey: ["rider-earn"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  if (isLoading) return <PageLoader />;
  if (!data.length) return <p className="rounded-2xl bg-white p-8 text-center text-ink-muted">{online ? "No orders yet. Stay online — new orders near you appear here." : "You're offline. Go online to receive orders."}</p>;

  return (
    <div className="flex flex-col gap-4">
      {data.map((o) => {
        const a = ACTION[o.status];
        const toBranch = ["accepted", "preparing", "ready"].includes(o.status);
        return (
          <article key={o.code} className="flex flex-col gap-3 rounded-[22px] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between"><b>#{o.code}</b><StatusBadge status={o.status} /></div>
            <div className="flex gap-2.5"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-ink" /><div><div className="text-xs text-ink-muted">PICKUP</div><b className="text-sm">{o.branch_name}</b></div></div>
            <div className="flex gap-2.5"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" /><div><div className="text-xs text-ink-muted">DROP · {o.contact_name}</div><b className="text-sm">{o.address_line}</b>
              <div className="text-xs text-ink-muted">{o.apartment}{o.rider_note && ` · “${o.rider_note}”`}</div></div></div>
            <ul className="rounded-xl bg-cream px-3 py-2 text-[13px]">{o.items.map((i) => <li key={i.id}>{i.qty} × {i.name}</li>)}</ul>
            <div className="flex justify-between rounded-xl bg-[#FFF7F3] px-3 py-2.5 text-[13px]">
              <span>{o.payment_method === "cod" ? "Cash on delivery" : `Paid online (${o.payment_method_label})`}</span>
              <b>Collect {o.payment_method === "cod" ? taka(o.total) : taka(0)}</b>
            </div>
            {a?.otp && (
              <label className="label">Customer's 4-digit code
                <input className="input text-center text-xl font-extrabold tracking-[10px]" inputMode="numeric" maxLength={4} value={otp[o.code] || ""} onChange={(e) => setOtp({ ...otp, [o.code]: e.target.value.replace(/\D/g, "") })} />
              </label>
            )}
            <div className="flex gap-2">
              <a href={`tel:${o.contact_phone}`} aria-label="Call customer" className="flex h-[52px] w-12 items-center justify-center rounded-[14px] border border-[#E9D9D2]"><Icon name="phone" size={18} /></a>
              <a href={toBranch ? directionsUrl(o.branch_lat, o.branch_lng) : directionsUrl(o.lat, o.lng)} target="_blank" rel="noreferrer" aria-label="Open in Google Maps"
                className="flex h-[52px] w-12 items-center justify-center rounded-[14px] border border-[#E9D9D2]"><Icon name="nav" size={18} /></a>
              {a ? (
                <button disabled={act.isPending || (a.otp && (otp[o.code] || "").length !== 4)} onClick={() => act.mutate({ code: o.code, status: a.to })} className="btn-brand h-[52px] flex-1 rounded-[14px]">{a.label}</button>
              ) : <span className="flex flex-1 items-center justify-center rounded-[14px] bg-cream text-sm font-semibold text-ink-muted">Kitchen is preparing…</span>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function History() {
  const { data = [], isLoading } = useQuery({ queryKey: ["rider-history"], queryFn: () => api.get("/rider/history/").then((r) => r.data) });
  if (isLoading) return <PageLoader />;
  if (!data.length) return <p className="rounded-2xl bg-white p-8 text-center text-ink-muted">No deliveries yet.</p>;
  return (
    <div className="flex flex-col gap-2">
      {data.map((h) => (
        <div key={h.code} className="flex justify-between rounded-2xl bg-white px-4 py-3 text-[13px]">
          <div><b>#{h.code}</b> · {h.branch}<div className="text-ink-muted">{dateTime(h.delivered_at)}</div></div><b>+ {taka(h.earning)}</b>
        </div>
      ))}
    </div>
  );
}

function Earnings({ data }) {
  if (!data) return <PageLoader />;
  const card = (label, x) => (
    <div className="flex justify-between rounded-2xl bg-white p-4"><div><div className="text-sm text-ink-muted">{label}</div><div className="text-2xl font-extrabold">{taka(x.amount)}</div></div>
      <div className="text-right text-sm text-ink-muted">{x.deliveries} deliveries<br />Cash {taka(x.cash_collected)}</div></div>
  );
  return (
    <div className="flex flex-col gap-3">
      {card("Today", data.today)}{card("Last 7 days", data.week)}{card("This month", data.month)}
      <p className="rounded-2xl bg-brand-tint p-4 text-sm font-semibold text-brand-dark">Cash collected but not yet deposited: {taka(data.unsettled_cash)}</p>
    </div>
  );
}
