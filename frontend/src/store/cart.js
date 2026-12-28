import { create } from "zustand";
import { persist } from "zustand/middleware";

const keyOf = (id, option) => `${id}:${option || ""}`;

export const useCart = create(
  persist(
    (set, get) => ({
      items: [], // {key, id, name, price, option, qty, color, image, slug}
      branchId: null,
      branchChosen: false, // true only when the customer picked a branch themselves
      address: null, // {line, lat, lng, apartment, phone, note, label}
      open: false,
      setOpen: (open) => set({ open }),
      setBranch: (branchId, chosen = true) => set({ branchId, branchChosen: chosen }),
      setAddress: (address) => set({ address }),
      add: (food, option = "", qty = 1) => {
        const opt = (food.options || []).find((o) => o.name === option);
        const unit = Number(food.branch_price ?? food.price) + Number(opt?.price || 0);
        const key = keyOf(food.id, option);
        const items = [...get().items];
        const i = items.findIndex((x) => x.key === key);
        if (i >= 0) items[i] = { ...items[i], qty: Math.min(50, items[i].qty + qty) };
        else items.push({ key, id: food.id, slug: food.slug, name: food.name, price: unit, option, qty, color: food.color, image: food.image });
        set({ items });
      },
      setQty: (key, qty) =>
        set({ items: qty <= 0 ? get().items.filter((x) => x.key !== key) : get().items.map((x) => (x.key === key ? { ...x, qty: Math.min(50, qty) } : x)) }),
      clear: () => set({ items: [] }),
      count: () => get().items.reduce((s, x) => s + x.qty, 0),
      subtotal: () => get().items.reduce((s, x) => s + x.qty * x.price, 0),
    }),
    { name: "bhoj-cart", partialize: (s) => ({ items: s.items, branchId: s.branchId, branchChosen: s.branchChosen, address: s.address }) }
  )
);
