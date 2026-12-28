import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { TAGS, taka } from "../lib/format";
import { useCart } from "../store/cart";
import { FoodImage } from "./FoodCard";
import { Icon, Modal } from "./ui";

export default function FoodModal({ food, onClose }) {
  const add = useCart((s) => s.add);
  const [option, setOption] = useState("");
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setOption(food?.options?.[0]?.name || "");
    setQty(1);
  }, [food]);

  if (!food) return <Modal open={false} onClose={onClose} />;
  const opt = food.options?.find((o) => o.name === option);
  const unit = Number(food.branch_price ?? food.price) + Number(opt?.price || 0);
  const tag = TAGS[food.tag];
  const unavailable = food.is_available === false;

  const submit = () => {
    add(food, option, qty);
    toast.success(`${qty} × ${food.name} added`);
    onClose();
  };

  return (
    <Modal open={!!food} onClose={onClose} label={food.name}>
      <div className="relative h-64">
        <FoodImage food={food} />
        <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow">
          <Icon name="x" />
        </button>
        {tag && <span className={`absolute left-4 top-4 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white ${tag.cls}`}>{tag.label}</span>}
      </div>
      <div className="flex flex-col gap-4 p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">{food.name}</h2>
            <p className="mt-1 text-sm text-ink-muted">
              {food.category_name} · ★ {Number(food.rating_avg).toFixed(1)} ({food.rating_count}) {food.is_veg && "· Veg"} {food.is_spicy && "· Spicy"}
            </p>
          </div>
          <div className="text-right">
            <strong className="text-xl">{taka(food.branch_price ?? food.price)}</strong>
            {food.old_price && <div className="text-sm text-[#8E8696] line-through">{taka(food.old_price)}</div>}
          </div>
        </div>
        {food.description && <p className="leading-relaxed text-ink-soft">{food.description}</p>}

        {food.options?.length > 0 && (
          <fieldset className="flex flex-col gap-2 rounded-2xl border border-ink-line p-4">
            <legend className="px-1 font-bold">Choose an option</legend>
            {food.options.map((o) => (
              <label key={o.name} className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
                <span className="flex items-center gap-3">
                  <input type="radio" name="opt" checked={option === o.name} onChange={() => setOption(o.name)} className="h-5 w-5 accent-brand" />
                  {o.name}
                </span>
                <span className="text-sm text-ink-muted">{Number(o.price) ? `+ ${taka(o.price)}` : "Included"}</span>
              </label>
            ))}
          </fieldset>
        )}

        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-2xl border border-ink-line">
            <button className="h-12 w-12 text-xl font-bold" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity">−</button>
            <span className="w-8 text-center font-bold" aria-live="polite">{qty}</span>
            <button className="h-12 w-12 text-xl font-bold" onClick={() => setQty(Math.min(50, qty + 1))} aria-label="Increase quantity">+</button>
          </div>
          <button onClick={submit} disabled={unavailable} className="btn-brand h-12 flex-1">
            {unavailable ? "Sold out at this branch" : `Add to cart · ${taka(unit * qty)}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
