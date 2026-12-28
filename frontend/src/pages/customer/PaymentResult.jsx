import { motion } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import { Icon } from "../../components/ui";

export default function PaymentResult() {
  const [p] = useSearchParams();
  const ok = p.get("status") === "success";
  const pending = p.get("status") === "pending";
  const code = p.get("order");
  return (
    <div className="wrap flex justify-center py-20">
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="card flex w-full max-w-md flex-col items-center gap-4 rounded-4xl p-10 text-center shadow-soft">
        <span className={`flex h-20 w-20 items-center justify-center rounded-full ${ok ? "bg-ok-soft text-ok" : "bg-brand-soft text-brand"}`}>
          <Icon name={ok ? "check" : "x"} size={36} />
        </span>
        <h1 className="text-3xl font-extrabold">{ok ? "Payment successful" : pending ? "Checking your payment" : "Payment not completed"}</h1>
        <p className="text-ink-muted">
          {ok ? "Your order is confirmed and the kitchen has it." : pending ? "We're confirming with the provider. Refresh your order in a minute."
            : "No money was taken. You can try again or choose cash on delivery."}
        </p>
        {code && <Link to={`/orders/${code}`} className="btn-brand w-full">{ok ? "Track my order" : "Go to my order"}</Link>}
        <Link to="/" className="font-bold text-ink-muted">Back to home</Link>
      </motion.div>
    </div>
  );
}
