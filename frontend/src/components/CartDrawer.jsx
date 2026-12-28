import { AnimatePresence, motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { taka } from "../lib/format";
import { useSite } from "../lib/hooks";
import { useCart } from "../store/cart";
import { Icon } from "./ui";

export default function CartDrawer() {
  const { items, open, setOpen, setQty } = useCart();
  const subtotal = useCart((s) => s.subtotal());
  const { data: site } = useSite();
  const nav = useNavigate();
  const min = Number(site?.settings?.min_order || 0);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 bg-ink/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
          <motion.aside role="dialog" aria-label="Your cart" onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white"
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 30, stiffness: 300 }}>
            <div className="flex items-center justify-between border-b border-ink-line p-5">
              <h2 className="text-xl font-extrabold">Your cart</h2>
              <button onClick={() => setOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream" aria-label="Close cart">
                <Icon name="x" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {items.length === 0 ? (
                <div className="py-20 text-center text-ink-muted">
                  <p className="mb-4">Your cart is empty. Add something tasty.</p>
                  <Link to="/menu" onClick={() => setOpen(false)} className="btn-ink">Browse the menu</Link>
                </div>
              ) : (
                <motion.ul layout className="flex flex-col gap-4">
                  <AnimatePresence initial={false}>
                    {items.map((x) => (
                      <motion.li key={x.key} layout initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                        className="flex items-center gap-3">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl" style={{ background: x.color }}>
                          {x.image && <img src={x.image} alt="" className="h-full w-full object-cover" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-bold">{x.name}</div>
                          <div className="text-[13px] text-ink-muted">{x.option && `${x.option} · `}{taka(x.price * x.qty)}</div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button className="h-9 w-9 rounded-xl border border-ink-line font-bold" onClick={() => setQty(x.key, x.qty - 1)} aria-label={`Remove one ${x.name}`}>−</button>
                          <span className="w-6 text-center font-bold">{x.qty}</span>
                          <button className="h-9 w-9 rounded-xl border border-ink-line font-bold" onClick={() => setQty(x.key, x.qty + 1)} aria-label={`Add one ${x.name}`}>+</button>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </motion.ul>
              )}
            </div>
            {items.length > 0 && (
              <div className="flex flex-col gap-3 border-t border-ink-line p-5">
                <div className="flex justify-between text-lg font-extrabold"><span>Subtotal</span><span>{taka(subtotal)}</span></div>
                <p className="text-[13px] text-ink-muted">Delivery fee and coupons are worked out at checkout.</p>
                {subtotal < min && <p className="rounded-xl bg-brand-tint p-3 text-sm font-semibold text-brand-dark">Add {taka(min - subtotal)} more to reach the minimum order.</p>}
                <button className="btn-brand h-14 text-base" disabled={subtotal < min} onClick={() => { setOpen(false); nav("/checkout"); }}>
                  Go to checkout
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
