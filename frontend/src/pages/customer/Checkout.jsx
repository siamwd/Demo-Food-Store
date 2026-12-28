import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import { MapPicker } from "../../components/Maps";
import { Icon, Spinner } from "../../components/ui";
import { api, errorText, list } from "../../lib/api";
import { PAYMENT_METHODS, taka } from "../../lib/format";
import { useDebounced, useSite } from "../../lib/hooks";
import { useAuth } from "../../store/auth";
import { useCart } from "../../store/cart";

export default function Checkout() {
  const nav = useNavigate();
  const user = useAuth((s) => s.user);
  const { items, address, setAddress, branchId, branchChosen, setBranch, setQty, clear } = useCart();
  const site = useSite().data?.settings;
  const enabled = site?.enabled_payment_methods || ["cod"];
  const [method, setMethod] = useState("bkash");
  const [coupon, setCoupon] = useState("");
  const [applied, setApplied] = useState("");
  const [form, setForm] = useState({ apartment: "", phone: user?.phone || "", note: "", name: user?.full_name || "" });

  const saved = useQuery({ queryKey: ["addresses"], queryFn: () => api.get("/auth/addresses/").then((r) => list(r.data)) });
  useEffect(() => {
    const def = saved.data?.find((a) => a.is_default);
    if (def && !address?.lat) applySaved(def);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved.data]);
  useEffect(() => { if (!enabled.includes(method)) setMethod(enabled[0]); }, [enabled.join(",")]); // eslint-disable-line

  function applySaved(a) {
    setAddress({ line: a.line, lat: Number(a.lat), lng: Number(a.lng), label: a.label });
    setForm((f) => ({ ...f, apartment: a.apartment, phone: a.phone || f.phone, note: a.note }));
  }

  const payloadItems = items.map((x) => ({ food_item: x.id, qty: x.qty, option: x.option }));
  const point = useDebounced(address?.lat ? `${address.lat},${address.lng}` : "", 400);
  const quote = useQuery({
    queryKey: ["quote", JSON.stringify(payloadItems), point, branchChosen ? branchId : 0, applied],
    enabled: items.length > 0 && !!point,
    retry: false,
    queryFn: () => api.post("/orders/quote/", {
      items: payloadItems, lat: address.lat, lng: address.lng, branch: site?.multi_branch && branchChosen ? branchId : null, coupon: applied,
    }).then((r) => r.data),
  });
  useEffect(() => { if (quote.data && !branchChosen) setBranch(quote.data.branch.id, false); }, [quote.data]); // eslint-disable-line
  const quoteError = quote.error ? errorText(quote.error) : null;
  useEffect(() => {
    if (quote.error?.response?.data?.coupon) { toast.error(errorText(quote.error)); setApplied(""); }
  }, [quote.error]);

  const place = useMutation({
    mutationFn: async () => {
      const { data: order } = await api.post("/orders/", {
        items: payloadItems, lat: address.lat, lng: address.lng, branch: site?.multi_branch && branchChosen ? branchId : null, coupon: applied,
        payment_method: method, contact_name: form.name, contact_phone: form.phone.replace(/[\s-]/g, ""),
        address_line: address.line, apartment: form.apartment, rider_note: form.note,
      });
      if (method === "cod") return { order, redirect: `/orders/${order.code}` };
      const { data } = await api.post(`/payments/${order.code}/init/`);
      return { order, redirect: data.redirect_url };
    },
    onSuccess: ({ redirect }) => {
      clear();
      if (redirect.startsWith("http")) window.location.href = redirect;
      else { toast.success("Order placed!"); nav(redirect); }
    },
    onError: (e) => toast.error(errorText(e)),
  });

  if (!items.length) {
    return (
      <div className="wrap py-24 text-center">
        <h1 className="mb-3 text-3xl font-extrabold">Your cart is empty</h1>
        <Link to="/menu" className="btn-brand">Browse the menu</Link>
      </div>
    );
  }
  const q = quote.data;
  const canPlace = q && address?.line && /^(\+?880|0)1[3-9]\d{8}$/.test(form.phone.replace(/[\s-]/g, "")) && !place.isPending;

  return (
    <div className="wrap flex flex-wrap items-start gap-7 pb-24 pt-9">
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
        <h1 className="text-4xl font-extrabold tracking-tight">Checkout</h1>
        <Box n={1} title="Delivery address">
          {saved.data?.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {saved.data.map((a) => (
                <button key={a.id} onClick={() => applySaved(a)}
                  className={`min-w-[200px] flex-1 rounded-2xl border-[1.5px] p-3.5 text-left ${address?.line === a.line ? "border-brand bg-brand-tint" : "border-[#E9D9D2] bg-white"}`}>
                  <b className="block">{a.label}</b><span className="text-[13px] text-ink-muted">{a.line}</span>
                </button>
              ))}
            </div>
          )}
          <MapPicker value={address} onChange={setAddress} />
          {address?.line && <p className="text-sm"><b>Deliver to:</b> {address.line}</p>}
          <div className="flex flex-wrap gap-3.5">
            <label className="label min-w-[200px] flex-1">Your name<input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="label min-w-[200px] flex-1">Mobile number<input className="input" inputMode="tel" placeholder="01XXXXXXXXX" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
            <label className="label min-w-[200px] flex-1">Apartment / floor<input className="input" value={form.apartment} onChange={(e) => setForm({ ...form, apartment: e.target.value })} /></label>
            <label className="label basis-full">Note for rider<input className="input" placeholder="e.g. call when at the gate" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
          </div>
        </Box>
        <Box n={2} title="Payment method">
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">
            {PAYMENT_METHODS.filter((m) => enabled.includes(m.id)).map((m) => (
              <button key={m.id} onClick={() => setMethod(m.id)} aria-pressed={method === m.id}
                className={`flex min-h-[84px] flex-col items-start justify-center gap-1.5 rounded-2xl border-[1.5px] p-3.5 text-left text-[13px] font-semibold text-ink-muted transition ${method === m.id ? "border-brand bg-brand-tint shadow-[0_0_0_3px_#FFD3DD]" : "border-[#E9D9D2] bg-white"}`}>
                <span className="h-6 w-9 rounded-md" style={{ background: m.color }} />
                <b className="text-base text-ink">{m.name}</b>{m.sub}
              </button>
            ))}
          </div>
          <p className="rounded-2xl bg-cream p-4 text-sm text-ink-soft">
            {method === "cod" ? `Keep the exact amount ready. Cash on delivery is available for orders under ${taka(site?.cod_limit)}.`
              : `You'll be taken to a secure ${PAYMENT_METHODS.find((m) => m.id === method)?.name} page to pay. Your order is confirmed the moment payment succeeds.`}
          </p>
        </Box>
      </main>

      <aside className="card sticky top-24 flex flex-[1_1_360px] flex-col gap-4 p-6 shadow-soft">
        <h2 className="text-xl font-extrabold">Order summary</h2>
        {q && (
          <p className="rounded-xl bg-ok-soft p-3 text-sm font-semibold text-ok">
            Cooked at {q.branch.name} · {q.distance_km} km · arrives in {q.eta}
            {branchChosen && <button type="button" className="ml-2 underline" onClick={() => setBranch(null, false)}>Use nearest</button>}
          </p>
        )}
        <ul className="flex flex-col gap-2.5 text-[15px]">
          {items.map((x) => <li key={x.key} className="flex justify-between gap-3"><span>{x.qty} × {x.name}{x.option && ` (${x.option})`}</span><span>{taka(x.price * x.qty)}</span></li>)}
        </ul>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setApplied(coupon.trim().toUpperCase()); }}>
          <label className="flex-1"><span className="sr-only">Coupon code</span>
            <input className="input border-dashed font-bold uppercase tracking-wider" placeholder="Coupon code" value={coupon} onChange={(e) => setCoupon(e.target.value)} />
          </label>
          {applied ? <button type="button" className="btn-ghost" onClick={() => { setApplied(""); setCoupon(""); }}>Remove</button> : <button className="btn-ink">Apply</button>}
        </form>
        {!address?.lat && <p className="text-sm font-semibold text-brand-dark">Set your delivery address to see fees.</p>}
        {quoteError && !quote.error?.response?.data?.coupon && (
          <div className="rounded-xl bg-brand-tint p-3 text-sm font-semibold text-brand-dark">
            {quoteError}
            {quote.error?.response?.data?.unavailable && (
              <button type="button" className="ml-2 underline" onClick={() => items.filter((x) => quote.error.response.data.unavailable.map(Number).includes(x.id)).forEach((x) => setQty(x.key, 0))}>
                Remove it from cart
              </button>
            )}
          </div>
        )}
        {quote.isFetching && <Spinner />}
        {q && (
          <div className="flex flex-col gap-2.5 border-t border-dashed border-[#E9D9D2] pt-4 text-[15px]">
            <Row l="Subtotal" r={taka(q.subtotal)} />
            <Row l={`Delivery fee (${q.distance_km} km)`} r={Number(q.delivery_fee) ? taka(q.delivery_fee) : "Free"} />
            <Row l="Platform fee" r={taka(q.platform_fee)} />
            {Number(q.discount) > 0 && <Row l={`Coupon ${q.coupon}`} r={`− ${taka(q.discount)}`} cls="text-ok" />}
            <Row l="Total" r={taka(q.total)} cls="mt-1.5 text-[22px] font-extrabold" />
          </div>
        )}
        <button onClick={() => place.mutate()} disabled={!canPlace} className="btn-brand h-14 text-base">
          {place.isPending ? <Spinner /> : <Icon name="lock" size={18} />}
          {method === "cod" ? "Place order" : `Pay ${q ? taka(q.total) : ""} with ${PAYMENT_METHODS.find((m) => m.id === method)?.name}`}
        </button>
        <p className="text-center text-xs text-ink-muted">By placing this order you agree to our <Link to="/page/terms" className="underline">Terms</Link> and <Link to="/page/refund" className="underline">Refund policy</Link>.</p>
      </aside>
    </div>
  );
}

const Row = ({ l, r, cls = "" }) => <div className={`flex justify-between ${cls}`}><span className={cls ? "" : "text-ink-muted"}>{l}</span><span>{r}</span></div>;

function Box({ n, title, children }) {
  return (
    <section className="card flex flex-col gap-4 rounded-3xl p-6 sm:p-7">
      <h2 className="flex items-center gap-3 text-xl font-bold">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-[13px] text-white">{n}</span>{title}
      </h2>
      {children}
    </section>
  );
}
