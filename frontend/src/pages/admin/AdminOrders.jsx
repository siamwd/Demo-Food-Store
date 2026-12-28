import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { PageHead } from "../../components/dash/DashLayout";
import { Modal, Spinner, StatusBadge } from "../../components/ui";
import { api, errorText, list } from "../../lib/api";
import { dateTime, STATUS, taka } from "../../lib/format";
import { useDebounced } from "../../lib/hooks";

const NEXT = {
  placed: ["accepted", "rejected", "cancelled"], accepted: ["preparing", "cancelled"], preparing: ["ready", "cancelled"],
  ready: ["picked_up"], picked_up: ["delivered"], pending_payment: ["cancelled"],
};

export default function AdminOrders() {
  const [status, setStatus] = useState("");
  const [branch, setBranch] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const q = useDebounced(search);
  const branches = useQuery({ queryKey: ["admin-branches-all"], queryFn: () => api.get("/admin/branches/", { params: { page_size: 100 } }).then((r) => list(r.data)) });
  const { data, isLoading } = useQuery({
    queryKey: ["admin-orders", status, branch, q, page], placeholderData: keepPreviousData, refetchInterval: 15000,
    queryFn: () => api.get("/admin/orders/", { params: { status: status || undefined, branch: branch || undefined, search: q || undefined, page } }).then((r) => r.data),
  });
  const rows = data?.results || [];

  return (
    <>
      <PageHead title="Order management" sub={`${data?.count ?? 0} orders`}>
        <input aria-label="Search orders" className="h-11 rounded-xl border border-[#ECE6EE] bg-white px-3 text-sm" placeholder="Order code, phone, email" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <select aria-label="Status" className="h-11 rounded-xl border border-[#ECE6EE] bg-white px-3 text-sm font-semibold" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select aria-label="Branch" className="h-11 rounded-xl border border-[#ECE6EE] bg-white px-3 text-sm font-semibold" value={branch} onChange={(e) => { setBranch(e.target.value); setPage(1); }}>
          <option value="">All branches</option>{(branches.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </PageHead>
      <div className="dash-card overflow-x-auto p-2">
        {isLoading ? <div className="p-10 text-center"><Spinner /></div> : (
          <table className="table min-w-[860px]">
            <thead><tr><th scope="col">Order</th><th scope="col">Time</th><th scope="col">Branch</th><th scope="col">Customer</th><th scope="col">Amount</th><th scope="col">Payment</th><th scope="col">Status</th><th scope="col">Rider</th></tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.code} className="cursor-pointer hover:bg-cream" onClick={() => setOpen(o.code)}>
                  <td className="font-bold">#{o.code}</td><td>{dateTime(o.created_at)}</td><td>{o.branch_name}</td><td>{o.contact_name}<div className="text-xs text-ink-muted">{o.contact_phone}</div></td>
                  <td>{taka(o.total)}</td><td>{o.payment_method_label}<div className="text-xs text-ink-muted">{o.payment_status}</div></td>
                  <td><StatusBadge status={o.status} /></td><td>{o.rider?.name || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {data?.count > 20 && (
        <div className="mt-4 flex justify-end gap-2 text-sm">
          <button className="btn-ghost h-10" disabled={!data.previous} onClick={() => setPage(page - 1)}>Previous</button>
          <button className="btn-ghost h-10" disabled={!data.next} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
      <OrderDetail code={open} onClose={() => setOpen(null)} />
    </>
  );
}

function OrderDetail({ code, onClose }) {
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const { data: o } = useQuery({ queryKey: ["admin-order", code], enabled: !!code, queryFn: () => api.get(`/admin/orders/${code}/`).then((r) => r.data) });
  const riders = useQuery({ queryKey: ["riders-all"], enabled: !!code, queryFn: () => api.get("/admin/riders/", { params: { page_size: 100 } }).then((r) => list(r.data)) });
  const done = (msg) => ({ onSuccess: () => { toast.success(msg); qc.invalidateQueries({ queryKey: ["admin-order", code] }); qc.invalidateQueries({ queryKey: ["admin-orders"] }); }, onError: (e) => toast.error(errorText(e)) });
  const move = useMutation({ mutationFn: (s) => api.post(`/admin/orders/${code}/status/`, { status: s, note }), ...done("Status updated") });
  const assign = useMutation({ mutationFn: (rider) => api.post(`/admin/orders/${code}/assign-rider/`, { rider }), ...done("Rider assigned") });
  const refund = useMutation({ mutationFn: () => api.post(`/admin/orders/${code}/mark-refunded/`), ...done("Marked as refunded") });

  return (
    <Modal open={!!code} onClose={onClose} label="Order details" wide>
      {!o ? <div className="p-10 text-center"><Spinner /></div> : (
        <div className="flex flex-col gap-5 p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-extrabold">#{o.code}</h2><StatusBadge status={o.status} />
          </div>
          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div><b>Customer</b><div>{o.contact_name} · {o.contact_phone}</div><div className="text-ink-muted">{o.customer_email}</div></div>
            <div><b>Address</b><div>{o.address_line}{o.apartment && `, ${o.apartment}`}</div>{o.rider_note && <div className="text-ink-muted">“{o.rider_note}”</div>}</div>
            <div><b>Branch</b><div>{o.branch_name} · {o.distance_km} km</div></div>
            <div><b>Payment</b><div>{o.payment_method_label} · {o.payment_status}</div></div>
          </div>
          <div className="rounded-2xl bg-cream p-4 text-sm">
            {o.items.map((i) => <div key={i.id} className="flex justify-between py-0.5"><span>{i.qty} × {i.name}{i.option && ` (${i.option})`}</span><span>{taka(i.line_total)}</span></div>)}
            <div className="mt-2 flex justify-between border-t border-dashed border-[#E9D9D2] pt-2"><span>Delivery + platform − discount</span><span>{taka(+o.delivery_fee + +o.platform_fee - o.discount)}</span></div>
            <div className="flex justify-between text-base font-extrabold"><span>Total</span><span>{taka(o.total)}</span></div>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="label min-w-[220px] flex-1">Rider
              <select className="input" value={o.rider?.id || ""} onChange={(e) => assign.mutate(e.target.value)} disabled={["delivered", "cancelled", "rejected"].includes(o.status)}>
                <option value="">Not assigned</option>
                {(riders.data || []).map((r) => <option key={r.id} value={r.user_id}>{r.name} {r.is_online ? "· online" : "· offline"}</option>)}
              </select>
            </label>
          </div>
          {NEXT[o.status] && (
            <div className="flex flex-col gap-3">
              <input className="input" placeholder="Note (shown in history; reason for reject/cancel)" value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                {NEXT[o.status].map((s) => (
                  <button key={s} onClick={() => move.mutate(s)} disabled={move.isPending}
                    className={["cancelled", "rejected"].includes(s) ? "btn-ghost" : "btn-brand"}>Mark {STATUS[s].label.toLowerCase()}</button>
                ))}
              </div>
            </div>
          )}
          {o.payment_status === "refund_pending" && <button className="btn-ink self-start" onClick={() => refund.mutate()}>Mark refund as done</button>}
          <div>
            <b className="text-sm">History</b>
            <ol className="mt-2 flex flex-col gap-1 text-sm text-ink-muted">
              {o.events.map((e, i) => <li key={i}>{dateTime(e.created_at)} · {STATUS[e.status]?.label || e.status.replace("_", " ")}{e.note && ` — ${e.note}`}</li>)}
            </ol>
          </div>
        </div>
      )}
    </Modal>
  );
}
