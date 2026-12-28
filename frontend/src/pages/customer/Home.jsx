import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import FoodCard from "../../components/FoodCard";
import FoodModal from "../../components/FoodModal";
import { Icon, Stars } from "../../components/ui";
import { api, list } from "../../lib/api";
import { useBranches, useCategories, useGeolocation, useSite } from "../../lib/hooks";
import { useCart } from "../../store/cart";

gsap.registerPlugin(ScrollTrigger);

const FIRST = 32; // 8 rows of 4 on desktop
const MORE = 12; // 3 more rows each time
const LOAD_DELAY = 2500; // wait at the last row before loading more

const FILTERS = [
  { id: "all", label: "All", params: {} },
  { id: "offers", label: "Offers", params: { offers: true } },
  { id: "rating", label: "Rating 4.5+", params: { min_rating: 4.5 } },
  { id: "fast", label: "Under 25 min", params: { max_prep: 15 } },
  { id: "cheap", label: "Under ৳ 300", params: { max_price: 299 } },
  { id: "veg", label: "Veg", params: { is_veg: true } },
];
const SORTS = [
  ["-sold_count", "Recommended"],
  ["-rating_avg", "Top rated"],
  ["prep_minutes", "Fastest"],
  ["price", "Price: low to high"],
  ["-price", "Price: high to low"],
];
const BANNER_THEME = {
  dark: "bg-ink text-white",
  brand: "bg-brand text-white",
  amber: "bg-amber text-ink",
};

export default function Home() {
  const { data: site } = useSite();
  const s = site?.settings;
  return (
    <>
      <Hero settings={s} />
      <Categories />
      <Offers banners={(site?.banners || []).filter((b) => b.placement === "offer")} />
      {s?.multi_branch && <Branches />}
      <FoodFeed multiBranch={s?.multi_branch} />
      <HowItWorks />
      <Reviews />
      <JoinUs />
    </>
  );
}

function Hero({ settings }) {
  const root = useRef(null);
  const nav = useNavigate();
  const { address, setAddress } = useCart();
  const geo = useGeolocation();
  const [text, setText] = useState(address?.line || "");

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".hero-in", { y: 40, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.09 });
      gsap.from(".hero-blob", { scale: 0.85, opacity: 0, duration: 1, ease: "power3.out", delay: 0.2 });
      gsap.from(".hero-float", { y: 30, opacity: 0, duration: 0.7, ease: "back.out(1.6)", stagger: 0.15, delay: 0.6 });
      gsap.to(".hero-float", { y: "-=10", duration: 2.4, ease: "sine.inOut", yoyo: true, repeat: -1, stagger: 0.4, delay: 1.4 });
    }, root);
    return () => ctx.revert();
  }, []);

  const locate = async () => {
    try {
      const p = await geo.locate();
      setAddress({ ...(address || {}), ...p, line: address?.line || "My current location" });
      setText((t) => t || "My current location");
    } catch { /* shown below */ }
  };
  const go = (e) => {
    e.preventDefault();
    if (text.trim()) setAddress({ ...(address || {}), line: text.trim() });
    nav("/menu");
  };
  const [head, tail] = (settings?.tagline || "Cooked fresh in our kitchens, at your door in 30 minutes.").split(/,(.+)/);

  return (
    <section ref={root} className="wrap flex flex-wrap items-center gap-12 pb-16 pt-10 lg:pt-14">
      <div className="flex min-w-[300px] flex-[1_1_520px] flex-col gap-6">
        <span className="hero-in self-start rounded-full bg-brand-soft px-3.5 py-2 text-[13px] font-bold tracking-wide text-brand-dark">FREE DELIVERY ON YOUR FIRST ORDER</span>
        <h1 className="hero-in text-[44px] font-extrabold leading-[1.02] tracking-[-2px] sm:text-[64px]">
          {head},{tail && <span className="text-brand">{tail}</span>}
        </h1>
        <p className="hero-in font-bn text-2xl font-semibold text-ink-muted">{settings?.tagline_bn || "ক্ষুধা লাগলেই — ডেমো স্টোর।"}</p>
        <form onSubmit={go} className="hero-in flex flex-wrap gap-2 rounded-[20px] bg-white p-2 shadow-soft">
          <label className="flex min-w-[220px] flex-1 items-center gap-2.5 px-3">
            <Icon name="pin" className="shrink-0 text-brand" />
            <span className="sr-only">Delivery address</span>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Enter your delivery address"
              className="h-[52px] w-full bg-transparent text-base font-medium outline-none" />
          </label>
          <button type="button" onClick={locate} className="h-14 rounded-[14px] bg-[#FFF1EC] px-4 text-sm font-semibold">
            {geo.loading ? "Locating…" : "Locate me"}
          </button>
          <button className="btn-brand h-14 rounded-[14px] px-7 text-base">Find food</button>
        </form>
        {geo.error && <p className="text-sm text-[#B3261E]">{geo.error}</p>}
        <div className="hero-in flex flex-wrap gap-5 text-sm font-semibold text-ink-muted">
          <span>● Live rider tracking</span><span>● bKash · Nagad · Rocket · Card · Cash</span><span>● Real reviews</span>
        </div>
      </div>
      <div className="relative min-h-[420px] flex-[1_1_420px] sm:min-h-[520px]">
        <div className="hero-blob absolute inset-0 left-10 overflow-hidden bg-[#FFD9CF]" style={{ borderRadius: "48% 52% 44% 56% / 52% 44% 56% 48%" }}>
          <svg viewBox="0 0 400 400" className="h-full w-full" aria-hidden="true">
            <circle cx="200" cy="210" r="140" fill="#fff" opacity=".6" />
            <circle cx="200" cy="210" r="104" fill="#FFB49E" />
            <circle cx="170" cy="190" r="26" fill="#D61F45" opacity=".85" />
            <circle cx="235" cy="225" r="20" fill="#FFB020" />
            <circle cx="205" cy="250" r="14" fill="#0B7A44" opacity=".8" />
          </svg>
        </div>
        <div className="hero-float absolute left-0 top-14 flex items-center gap-3 rounded-[18px] bg-white px-4 py-3.5 shadow-lift">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ok-soft text-ok"><Icon name="check" /></span>
          <div><div className="text-[13px] text-ink-muted">Live tracking</div><div className="font-bold">Rider is 4 min away</div></div>
        </div>
        <div className="hero-float absolute bottom-14 right-2 rounded-[18px] bg-ink px-5 py-4 text-white shadow-lift">
          <div className="text-[13px] text-[#CFC8D4]">Today's deal</div>
          <div className="text-[22px] font-extrabold">40% off · DEMO40</div>
        </div>
      </div>
    </section>
  );
}

function Categories() {
  const { data: cats = [] } = useCategories();
  const nav = useNavigate();
  return (
    <section className="wrap pb-14">
      <div className="mb-6 flex items-end justify-between">
        <h2 className="text-[32px] font-extrabold tracking-tight">What are you craving?</h2>
        <Link to="/menu" className="font-bold text-brand">See all</Link>
      </div>
      <div className="flex gap-4 overflow-x-auto pb-2">
        {cats.map((c, i) => (
          <motion.button key={c.id} onClick={() => nav(`/menu?category=${c.slug}`)} className="flex w-[104px] shrink-0 flex-col items-center gap-2.5 text-sm font-semibold"
            initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }}
            whileHover={{ y: -4 }}>
            <span className="h-[88px] w-[88px] overflow-hidden rounded-full" style={{ background: c.color }}>
              {c.image && <img src={c.image} alt="" className="h-full w-full object-cover" />}
            </span>
            {c.name}
          </motion.button>
        ))}
      </div>
    </section>
  );
}

function Offers({ banners }) {
  if (!banners.length) return null;
  return (
    <section id="offers" className="wrap flex flex-wrap gap-5 pb-16">
      {banners.map((b, i) => (
        <motion.div key={b.id} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
          className={`relative flex min-h-[200px] flex-col justify-between gap-4 overflow-hidden rounded-4xl p-8 ${BANNER_THEME[b.theme] || BANNER_THEME.dark} ${i === 0 ? "flex-[2_1_460px]" : "flex-[1_1_260px]"}`}>
          {b.image && <img src={b.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
          <div className="relative z-10 flex h-full flex-col justify-between gap-4">
            {b.eyebrow && <span className="text-[13px] font-bold tracking-wide opacity-80">{b.eyebrow}</span>}
            <div className="text-[28px] font-extrabold leading-tight tracking-tight">{b.title}</div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {b.subtitle && <span className="font-semibold">{b.subtitle}</span>}
              {b.cta_text && <Link to={b.cta_link || "/menu"} className="rounded-full bg-white px-5 py-3 font-bold text-ink">{b.cta_text}</Link>}
            </div>
          </div>
        </motion.div>
      ))}
    </section>
  );
}

function Branches() {
  const address = useCart((s) => s.address);
  const { branchId, branchChosen, setBranch } = useCart();
  const point = address?.lat ? { lat: address.lat, lng: address.lng } : null;
  const { data: branches = [] } = useBranches(point);
  const sorted = [...branches].sort((a, b) => (a.distance_km ?? 99) - (b.distance_km ?? 99));
  const nearestOpen = sorted.find((b) => b.is_open);

  // Until the customer picks a branch, follow the nearest open one for their address.
  useEffect(() => {
    if (!branchChosen && nearestOpen && nearestOpen.id !== branchId) setBranch(nearestOpen.id, false);
  }, [branchChosen, branchId, nearestOpen, setBranch]);

  if (branches.length < 2) return null;
  const current = branches.find((b) => b.id === branchId);
  return (
    <section id="branches" className="wrap pb-16">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[32px] font-extrabold tracking-tight">Our branches</h2>
          <p className="mt-1.5 text-ink-muted">Your order is cooked at the branch you pick. We suggest the nearest one.</p>
        </div>
        {current && <span className="text-sm font-semibold">Delivering from: <span className="text-brand">{current.name}</span></span>}
      </div>
      <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
        {sorted.map((b) => (
          <button key={b.id} onClick={() => b.is_open && setBranch(b.id)} disabled={!b.is_open}
            className={`card overflow-hidden text-left transition hover:shadow-lift disabled:cursor-not-allowed ${branchId === b.id ? "ring-2 ring-brand" : ""}`}>
            <div className="relative h-[140px] bg-[#F7D3C4]">
              {b.image && <img src={b.image} alt="" className="h-full w-full object-cover" />}
              {nearestOpen?.id === b.id && b.distance_km != null && (
                <span className="absolute left-3 top-3 rounded-lg bg-ok px-2.5 py-1.5 text-xs font-bold text-white">NEAREST · {b.distance_km} km</span>
              )}
            </div>
            <div className="flex flex-col gap-1.5 p-4">
              <h3 className="text-[17px] font-bold">{b.name}</h3>
              <p className="text-[13px] text-ink-muted">{b.address}</p>
              <p className="text-[13px]">
                <span className={`font-bold ${b.is_open ? "text-ok" : "text-[#B3261E]"}`}>{b.is_open ? "Open" : "Closed"}</span>
                <span className="text-ink-muted"> · {b.opens_at.slice(0, 5)} – {b.closes_at.slice(0, 5)}</span>
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

function FoodFeed({ multiBranch }) {
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("-sold_count");
  const [open, setOpen] = useState(null);
  const [favs, setFavs] = useState(() => JSON.parse(localStorage.getItem("bhoj-favs") || "[]"));
  const [waiting, setWaiting] = useState(false);
  const branchId = useCart((s) => s.branchId);
  const { data: branches = [] } = useBranches();
  const branchName = multiBranch ? branches.find((b) => b.id === branchId)?.name?.replace(" branch", "") : null;
  const sentinel = useRef(null);
  const params = FILTERS.find((f) => f.id === filter).params;

  const q = useInfiniteQuery({
    queryKey: ["feed", filter, sort, multiBranch ? branchId : null],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api.get("/foods/", {
        params: { ...params, ordering: sort, offset: pageParam, limit: pageParam === 0 ? FIRST : MORE, ...(multiBranch && branchId ? { branch: branchId } : {}) },
      }).then((r) => ({ ...r.data, offset: pageParam })),
    getNextPageParam: (last) => (last.next ? last.offset + last.results.length : undefined),
  });
  const foods = q.data?.pages.flatMap((p) => p.results) || [];
  const total = q.data?.pages[0]?.count ?? 0;

  // Infinite scroll: when the last row comes into view, wait 2.5 s, then load 3 more rows.
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = q;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage || isFetchingNextPage || waiting) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setWaiting(true), { rootMargin: "0px 0px 120px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, waiting, foods.length]);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => fetchNextPage().finally(() => setWaiting(false)), LOAD_DELAY);
    return () => clearTimeout(timer);
  }, [waiting, fetchNextPage]);

  useEffect(() => localStorage.setItem("bhoj-favs", JSON.stringify(favs)), [favs]);
  const toggleFav = (id) => setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  const loadingMore = waiting || q.isFetchingNextPage;

  return (
    <section id="feed" className="wrap pb-20">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[36px] font-extrabold tracking-tight">All dishes near you</h2>
          <p className="mt-1.5 text-ink-muted">{q.isLoading ? "Loading dishes…" : `Showing ${foods.length} of ${total} dishes · scroll for more`}</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-11 rounded-xl border border-[#E9D9D2] bg-white px-3 font-semibold">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      <div className="mb-7 flex flex-wrap gap-2.5">
        {FILTERS.map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)} className={`chip ${filter === f.id ? "chip-on" : ""}`} aria-pressed={filter === f.id}>{f.label}</button>
        ))}
      </div>

      <div className="grid gap-6 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
        {foods.map((f, i) => (
          <FoodCard key={f.id} food={f} index={i} onOpen={setOpen} fav={favs.includes(f.id)} onFav={toggleFav} branchLabel={branchName} />
        ))}
        {(q.isLoading || loadingMore) && Array.from({ length: q.isLoading ? 8 : 8 }).map((_, i) => <div key={`sk${i}`} className="skeleton h-[300px]" />)}
      </div>

      {!q.isLoading && foods.length === 0 && <p className="py-16 text-center text-ink-muted">No dishes match this filter right now.</p>}
      <div ref={sentinel} className="flex flex-col items-center gap-3 pt-8" aria-live="polite">
        {loadingMore && <span className="font-semibold text-ink-muted">Loading more dishes…</span>}
        {!loadingMore && q.hasNextPage && <button onClick={() => q.fetchNextPage()} className="btn-ghost rounded-full text-ink-muted">Keep scrolling for more · or tap to load</button>}
        {!q.hasNextPage && foods.length > 0 && (
          <>
            <span className="font-semibold text-ink-muted">You've seen every dish near you.</span>
            <Link to="/menu" className="btn-ink rounded-full">See the full menu</Link>
          </>
        )}
      </div>
      <FoodModal food={open} onClose={() => setOpen(null)} />
    </section>
  );
}

function HowItWorks() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".step", { y: 40, opacity: 0, stagger: 0.12, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: ref.current, start: "top 80%" } });
    }, ref);
    return () => ctx.revert();
  }, []);
  const steps = [
    ["Set your location", "Pin your address on the map so riders find you first time."],
    ["Pick your food", "Search the menu, filter by category, price or rating, and add to cart."],
    ["Pay your way", "bKash, Nagad, Rocket, Visa / Mastercard or cash on delivery."],
    ["Track it live", "Watch our kitchen prepare it and the rider arrive, minute by minute."],
  ];
  return (
    <section ref={ref} className="border-y border-ink-line bg-white">
      <div className="wrap py-16">
        <h2 className="mb-8 text-[32px] font-extrabold tracking-tight">Order in four taps</h2>
        <div className="flex flex-wrap gap-6">
          {steps.map(([t, d], i) => (
            <div key={t} className="step flex min-w-[220px] flex-1 flex-col gap-2.5">
              <span className="text-[44px] font-extrabold text-brand">0{i + 1}</span>
              <strong className="text-lg">{t}</strong>
              <span className="text-ink-muted">{d}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Reviews() {
  const { data } = useQuery({ queryKey: ["reviews-home"], queryFn: () => api.get("/reviews/", { params: { page_size: 3 } }).then((r) => list(r.data)) });
  if (!data?.length) return null;
  return (
    <section className="wrap py-16">
      <h2 className="mb-6 text-[32px] font-extrabold tracking-tight">What customers say</h2>
      <div className="flex flex-wrap gap-5">
        {data.map((r) => (
          <figure key={r.id} className="card flex min-w-[280px] flex-1 flex-col gap-4 p-7">
            <Stars value={r.rating} size={18} />
            <blockquote className="text-[17px] leading-relaxed">“{r.comment || "Great food!"}”</blockquote>
            <figcaption className="text-sm"><strong>{r.customer_name}</strong><div className="text-ink-muted">{r.branch_name} · {r.items.join(", ")}</div></figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function JoinUs() {
  return (
    <section className="wrap flex flex-wrap gap-5 pb-20">
      <div className="flex min-w-[300px] flex-1 flex-col gap-3.5 rounded-4xl bg-brand-soft p-10">
        <span className="text-[13px] font-bold tracking-wide text-brand-dark">PARTIES &amp; OFFICES</span>
        <h3 className="text-[32px] font-extrabold leading-tight tracking-tight">Catering for 20 to 500 guests</h3>
        <p className="text-ink-soft">Weddings, office lunches and events: set menus cooked at your nearest branch and delivered on time.</p>
        <Link to="/contact?subject=Catering" className="btn-brand self-start rounded-full">Request a catering quote</Link>
      </div>
      <div className="flex min-w-[300px] flex-1 flex-col gap-3.5 rounded-4xl bg-ink p-10 text-white">
        <span className="text-[13px] font-bold tracking-wide text-[#FF8FA6]">FOR RIDERS</span>
        <h3 className="text-[32px] font-extrabold leading-tight tracking-tight">Ride on your own schedule</h3>
        <p className="text-[#CFC8D4]">Get assigned orders nearby, navigate with Google Maps and track earnings daily.</p>
        <Link to="/contact?subject=Rider" className="btn self-start rounded-full bg-white text-ink">Join as a rider</Link>
      </div>
    </section>
  );
}
