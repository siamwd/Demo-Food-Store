import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useSearchParams } from "react-router-dom";
import { Icon } from "../../components/ui";
import { api, errorText } from "../../lib/api";
import { PAYMENT_METHODS } from "../../lib/format";

/** Sandbox payment page used while PAYMENT_MOCK=True on the server. */
export default function PaymentMock() {
  const [p] = useSearchParams();
  const method = PAYMENT_METHODS.find((m) => m.id === p.get("method")) || PAYMENT_METHODS[1];
  const done = useMutation({
    mutationFn: (outcome) => api.post(`/payments/mock/${p.get("payment")}/complete/`, { outcome }).then((r) => r.data),
    onSuccess: (d) => { const u = new URL(d.redirect_url); window.location.href = u.pathname + u.search; },
    onError: (e) => toast.error(errorText(e)),
  });
  return (
    <div className="wrap flex justify-center py-16">
      <div className="card w-full max-w-md overflow-hidden rounded-4xl text-center shadow-soft">
        <div className="p-8 text-white" style={{ background: method.color }}>
          <div className="text-sm font-bold opacity-80">TEST PAYMENT</div>
          <div className="mt-1 text-3xl font-extrabold">{method.name}</div>
        </div>
        <div className="flex flex-col gap-4 p-8">
          <p className="text-ink-muted">This is the sandbox gateway. With real merchant keys in the server .env, customers see the real {method.name} page here.</p>
          <button className="btn-brand h-14" disabled={done.isPending} onClick={() => done.mutate("success")}><Icon name="check" />Approve payment</button>
          <button className="btn-ghost" disabled={done.isPending} onClick={() => done.mutate("cancel")}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
