import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useState } from "react";
import toast from "react-hot-toast";
import { Link, useParams } from "react-router-dom";
import { TrackMap } from "../../components/Maps";
import { Icon, PageLoader, StatusBadge } from "../../components/ui";
import { api, errorText } from "../../lib/api";
import { taka, timeOnly } from "../../lib/format";

const STEPS = [
  ["placed", "Order placed", "created_at"],
  ["accepted", "Kitchen accepted", "accepted_at"],
  ["ready", "Food is ready", "ready_at"],
  ["picked_up", "On the way", "picked_up_at"],
  ["delivered", "Delivered", "delivered_at"],
];
const RANK = { pending_payment: -1, placed: 0, accepted: 1, preparing: 1, ready: 2, picked_up: 3, delivered: 4 };

export default function Track() {
  const { code } = useParams();
  const qc = useQueryClient();
  const { data: o, isLoading, error } = useQuery({
    queryKey: ["order", code],
    queryFn: () => api.get(`/orders/${code}/`).then((r) => r.data),
    refetchInterval: (q) => (["delivered", "cancelled", "rejected"].includes(q.state.data?.status) ? false : 5000),
  });
  const cancel = useMutation({
    mutationFn: () => api.post(`/orders/${code}/cancel/`),
    onSuccess: () => { toast.success("Order cancelled"); qc.invalidateQueries({ queryKey: ["order", code] }); },
    onError: (e) => toast.error(errorText(e)),
  });
  const pay = useMutation({
    mutationFn: () => api.post(`/payments/${code}/init/`).then((r) => r.data),
    onSuccess: (d) => (window.location.href = d.redirect_url),
    onError: (e) => toast.error(errorText(e)),
  });

  if (isLoading) return <PageLoader />;
  if (error) return <div className="wrap py-24 text-center">{errorText(error)}</div>;
  const rank = RANK[o.status] ?? -1;
  const ended = ["cancelled", "rejected"].includes(o.status);
  const headline = {
    pending_payment: "Waiting for payment", placed: "Waiting for the kitchen", accepted: "Kitchen accepted your order",
    preparing: "Your food is being prepared", ready: "Packed and waiting for the rider", picked_up: "Rider is on the way",
    delivered: "Delivered. Enjoy your meal!", cancelled: "Order cancelled", rejected: "The branch could not take this order",
  }[o.status];

  return (
    <div className="wrap flex flex-col gap-10 pb-24 pt-9">
      <div className="flex flex-wrap items-stretch gap-7">
        <section className="relative min-w-0 flex-[999_1_560px]">
          <TrackMap branch={{ lat: o.branch_lat, lng: o.branch_lng }} customer={{ lat: o.lat, lng: o.lng }} rider={o.rider} height={520} />
          {o.rider && (
            <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              className="absolute inset-x-5 bottom-5 flex flex-wrap items-center gap-4 rounded-[22px] bg-white p-5 shadow-lift">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFE0CC] text-lg font-extrabold">{o.rider.name[0]}</span>
              <div className="min-w-[160px] flex-1"><b className="text-[17px]">{o.rider.name}</b><div className="text-[13px] text-ink-muted">{o.rider.vehicle} · {o.rider.plate}</div></div>
              {o.rider.phone && <a href={`tel:${o.rider.phone}`} className="btn-brand"><Icon name="phone" size={18} />Call rider</a>}
            </motion.div>
          )}
        </section>
        <aside className="card flex flex-[1_1_360px] flex-col gap-6 rounded-4xl p-7">
          <div>
            <div className="flex items-center justify-between gap-3 text-[13px] font-semibold text-ink-muted"><span>Order #{o.code} · {o.branch_name}</span><StatusBadge status={o.status} /></div>
            <h1 className="mt-2 text-[30px] font-extrabold leading-tight tracking-tight">{headline}</h1>
            {!ended && o.status !== "delivered" && <p className="mt-1 font-semibold text-ink-muted">Estimated arrival: {o.eta_min}–{o.eta_max} min after acceptance</p>}
            {o.reject_reason && <p className="mt-2 text-sm text-ink-soft">Reason: {o.reject_reason}</p>}
            {ended && o.payment_status === "refund_pending" && <p className="mt-2 rounded-xl bg-cream p-3 text-sm">Your payment will be refunded to the same account.</p>}
          </div>
          {!ended && (
            <ol className="flex flex-col gap-4">
              {STEPS.map(([key, label, at], i) => {
                const done = rank >= i, current = rank + 1 === i;
                return (
                  <li key={key} className="flex items-start gap-3.5">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${done ? "bg-ok text-white" : current ? "bg-brand text-white" : "bg-ink-line text-ink-muted"}`}>
                      {done ? <Icon name="check" size={14} /> : i + 1}
                    </span>
                    <div><b className={done || current ? "" : "text-ink-muted"}>{label}</b>{o[at] && done && <div className="text-[13px] text-ink-muted">{timeOnly(o[at])}</div>}</div>
                  </li>
                );
              })}
            </ol>
          )}
          {o.delivery_otp && rank >= 1 && rank < 4 && (
            <div className="rounded-2xl bg-ink p-4 text-white">
              <div className="text-[13px] text-[#CFC8D4]">Share this code with the rider at delivery</div>
              <div className="text-3xl font-extrabold tracking-[10px]">{o.delivery_otp}</div>
            </div>
          )}
          <div className="border-t border-dashed border-[#E9D9D2] pt-4 text-[15px]">
            {o.items.map((i) => <div key={i.id} className="flex justify-between py-1"><span>{i.qty} × {i.name}{i.option && ` (${i.option})`}</span><span>{taka(i.line_total)}</span></div>)}
            <div className="mt-2 flex justify-between font-extrabold"><span>Total · {o.payment_method_label}</span><span>{taka(o.total)}</span></div>
          </div>
          {o.status === "pending_payment" && <button onClick={() => pay.mutate()} className="btn-brand">Pay now</button>}
          {["pending_payment", "placed"].includes(o.status) && (
            <button onClick={() => window.confirm("Cancel this order?") && cancel.mutate()} className="btn-ghost">Cancel order</button>
          )}
          {o.status === "delivered" && !o.has_review && <ReviewForm code={o.code} hasRider={!!o.rider} />}
          <Link to="/contact" className="text-center font-bold text-brand">Need help with this order?</Link>
        </aside>
      </div>
    </div>
  );
}

function ReviewForm({ code, hasRider }) {
  const qc = useQueryClient();
  const [rating, setRating] = useState(5);
  const [rider, setRider] = useState(5);
  const [comment, setComment] = useState("");
  const m = useMutation({
    mutationFn: () => api.post("/reviews/", { order_code: code, rating, rider_rating: hasRider ? rider : null, comment }),
    onSuccess: () => { toast.success("Thanks for your review!"); qc.invalidateQueries({ queryKey: ["order", code] }); },
    onError: (e) => toast.error(errorText(e)),
  });
  const StarPick = ({ value, set, label }) => (
    <div className="flex items-center justify-between">
      <span className="text-sm font-semibold">{label}</span>
      <div className="flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} onClick={() => set(i)} aria-label={`${i} stars`} className="p-1 text-amber"><Icon name="star" size={26} fill={i <= value ? "currentColor" : "none"} /></button>
        ))}
      </div>
    </div>
  );
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-cream p-4">
      <b>How was your order?</b>
      <StarPick value={rating} set={setRating} label="Food" />
      {hasRider && <StarPick value={rider} set={setRider} label="Rider" />}
      <textarea className="input h-auto py-3" rows={3} placeholder="Tell us more (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <button onClick={() => m.mutate()} disabled={m.isPending} className="btn-ink">Submit review</button>
    </div>
  );
}
