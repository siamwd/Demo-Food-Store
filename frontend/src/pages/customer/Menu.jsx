import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import FoodCard from "../../components/FoodCard";
import FoodModal from "../../components/FoodModal";
import { Icon } from "../../components/ui";
import { api } from "../../lib/api";
import { taka } from "../../lib/format";
import { useBranches, useCategories, useDebounced, useSite } from "../../lib/hooks";
import { useCart } from "../../store/cart";

export default function Menu() {
  const [params, setParams] = useSearchParams();
  const category = params.get("category") || "";
  const [search, setSearch] = useState(params.get("q") || "");
  const q = useDebounced(search, 350);
  const [open, setOpen] = useState(null);
  const { data: cats = [] } = useCategories();
  const multi = useSite().data?.settings?.multi_branch;
  const { data: branches = [] } = useBranches();
  const { branchId, setBranch, setOpen: openCart } = useCart();
  const count = useCart((s) => s.count());
  const subtotal = useCart((s) => s.subtotal());
  const branch = branches.find((b) => b.id === branchId);

  const feed = useInfiniteQuery({
    queryKey: ["menu", category, q, multi ? branchId : null],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.get("/foods/", { params: { page: pageParam, page_size: 24, category: category || undefined, search: q || undefined, ...(multi && branchId ? { branch: branchId } : {}) } }).then((r) => r.data),
    getNextPageParam: (last, all) => (last.next ? all.length + 1 : undefined),
  });
  const foods = feed.data?.pages.flatMap((p) => p.results) || [];

  const pick = (slug) => {
    const next = new URLSearchParams(params);
    slug ? next.set("category", slug) : next.delete("category");
    setParams(next, { replace: true });
  };

  return (
    <div className="wrap pb-24 pt-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[40px] font-extrabold tracking-tight">Our menu</h1>
          <p className="text-ink-muted">{branch ? `${branch.name} · ${branch.is_open ? "open now" : "closed now"}` : "Fresh from our kitchens"}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="flex h-12 min-w-[260px] items-center gap-2 rounded-2xl border border-[#E9D9D2] bg-white px-4">
            <Icon name="search" size={18} className="text-ink-muted" />
            <span className="sr-only">Search dishes</span>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dishes or categories" className="w-full bg-transparent font-medium outline-none" />
          </label>
          {multi && branches.length > 1 && (
            <label className="flex items-center gap-2 text-sm font-semibold">
              Branch
              <select value={branchId || ""} onChange={(e) => setBranch(Number(e.target.value))} className="h-12 rounded-2xl border border-[#E9D9D2] bg-white px-3 font-semibold">
                {branches.map((b) => <option key={b.id} value={b.id} disabled={!b.is_open}>{b.name}{b.is_open ? "" : " (closed)"}</option>)}
              </select>
            </label>
          )}
        </div>
      </div>

      <nav className="sticky top-[72px] z-30 -mx-4 mb-8 flex gap-2 overflow-x-auto bg-cream/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-full sm:border sm:border-ink-line sm:bg-white sm:p-1.5">
        <button onClick={() => pick("")} className={`whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold ${!category ? "bg-ink text-white" : ""}`}>All</button>
        {cats.map((c) => (
          <button key={c.id} onClick={() => pick(c.slug)} className={`whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold ${category === c.slug ? "bg-ink text-white" : ""}`}>
            {c.name}
          </button>
        ))}
      </nav>

      <div className="grid gap-6 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
        {foods.map((f, i) => <FoodCard key={f.id} food={f} index={i} onOpen={setOpen} />)}
        {(feed.isLoading || feed.isFetchingNextPage) && Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-[300px]" />)}
      </div>
      {!feed.isLoading && !foods.length && <p className="py-16 text-center text-ink-muted">Nothing found. Try another word or category.</p>}
      {feed.hasNextPage && (
        <div className="mt-10 text-center">
          <button onClick={() => feed.fetchNextPage()} className="btn-ghost rounded-full">Show more dishes</button>
        </div>
      )}

      {count > 0 && (
        <button onClick={() => openCart(true)} className="fixed bottom-5 left-1/2 z-40 flex h-14 w-[min(92vw,420px)] -translate-x-1/2 items-center justify-between rounded-2xl bg-brand px-5 font-bold text-white shadow-lift">
          <span className="rounded-lg bg-white/20 px-2 py-1">{count}</span>
          <span>View cart</span>
          <span>{taka(subtotal)}</span>
        </button>
      )}
      <FoodModal food={open} onClose={() => setOpen(null)} />
    </div>
  );
}
