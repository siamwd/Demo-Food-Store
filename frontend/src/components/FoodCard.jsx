import { motion } from "framer-motion";
import toast from "react-hot-toast";
import { TAGS, taka } from "../lib/format";
import { useCart } from "../store/cart";
import { Icon } from "./ui";

export function FoodImage({ food, className = "" }) {
  return food.image ? (
    <img src={food.image} alt={food.name} loading="lazy" className={`h-full w-full object-cover ${className}`} />
  ) : (
    <div className={`flex h-full w-full items-center justify-center ${className}`} style={{ background: food.color }} aria-hidden="true">
      <svg width="96" height="96" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r="40" fill="#fff" opacity=".55" />
        <circle cx="48" cy="48" r="28" fill="#fff" opacity=".7" />
      </svg>
    </div>
  );
}

export default function FoodCard({ food, onOpen, fav, onFav, branchLabel, index = 0 }) {
  const add = useCart((s) => s.add);
  const tag = TAGS[food.tag];
  const unavailable = food.is_available === false;
  const price = food.branch_price ?? food.price;

  const quickAdd = (e) => {
    e.stopPropagation();
    if (food.options?.length) return onOpen(food);
    add(food);
    toast.success(`${food.name} added to cart`);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.35, delay: (index % 4) * 0.05 }}
      className={`group card relative overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-lift ${unavailable ? "opacity-60" : ""}`}>
      <button onClick={() => onOpen(food)} className="relative block h-[170px] w-full overflow-hidden text-left" aria-label={`View ${food.name}`}>
        <FoodImage food={food} className="transition duration-500 group-hover:scale-105" />
        {tag && <span className={`absolute left-3 top-3 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white ${tag.cls}`}>{tag.label}</span>}
        {unavailable && <span className="absolute inset-x-3 bottom-3 rounded-lg bg-white/95 px-3 py-1.5 text-center text-xs font-bold text-[#B3261E]">Sold out at this branch</span>}
      </button>
      {onFav && (
        <button onClick={() => onFav(food.id)} aria-label={fav ? "Remove from favourites" : "Save to favourites"}
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white text-brand shadow">
          <Icon name="heart" size={18} fill={fav ? "currentColor" : "none"} />
        </button>
      )}
      <div className="flex flex-col gap-1.5 px-4 pb-4 pt-3.5">
        <div className="flex justify-between gap-2">
          <h3 className="text-base font-bold leading-snug">{food.name}</h3>
          {Number(food.rating_avg) > 0 && <span className="whitespace-nowrap text-[13px] font-bold">★ {Number(food.rating_avg).toFixed(1)}</span>}
        </div>
        <p className="text-[13px] text-ink-muted">
          {food.category_name} · {food.prep_minutes + 10} min{branchLabel ? ` · ${branchLabel}` : ""}
        </p>
        <div className="mt-1 flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <strong className="text-lg">{taka(price)}</strong>
            {food.old_price && <s className="text-[13px] text-[#8E8696]">{taka(food.old_price)}</s>}
          </div>
          <button onClick={quickAdd} disabled={unavailable} aria-label={`Add ${food.name} to cart`}
            className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-brand text-white transition hover:bg-brand-dark active:scale-90 disabled:bg-[#B7AEBC]">
            <Icon name="plus" size={22} />
          </button>
        </div>
      </div>
    </motion.article>
  );
}
