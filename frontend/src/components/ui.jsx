import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { STATUS } from "../lib/format";

const P = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
const paths = {
  pin: <><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></>,
  cart: <><path d="M6 6h15l-1.5 9h-12z" /><path d="M6 6 5 2H2" /><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  heart: <path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9z" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  check: <path d="m5 12 5 5 9-10" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  phone: <path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2" />,
  nav: <path d="m3 11 18-8-8 18-2-8z" />,
  bike: <><circle cx="6" cy="17" r="3" /><circle cx="18" cy="17" r="3" /><path d="M6 17h4l3-7h4l1 7M13 10l-2-3H8" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  chart: <path d="M4 19V9M10 19V5M16 19v-7M22 19H2" />,
  box: <path d="M4 7h16v13H4zM8 7V4h8v3" />,
  logout: <path d="M15 4h4v16h-4M10 17l5-5-5-5M15 12H3" />,
  plus: <path d="M12 5v14M5 12h14" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  star: <path d="m12 3 2.7 5.6 6.3.9-4.5 4.4 1 6.1L12 17l-5.5 3 1-6.1L3 9.5l6.3-.9z" />,
};

export function Icon({ name, size = 20, className = "", fill }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...P} fill={fill || "none"} className={className} aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function Logo({ light = false, className = "" }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
        <rect width="36" height="36" rx="11" fill="#D61F45" />
        <path d="M10 19c0-4.4 3.6-8 8-8s8 3.6 8 8H10z" fill="#fff" />
        <rect x="8" y="21" width="20" height="3" rx="1.5" fill="#fff" />
      </svg>
      <span className={`text-2xl font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}>Demo Store</span>
    </span>
  );
}

export function Spinner({ size = 20, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`animate-spin ${className}`} aria-label="Loading">
      <circle cx="12" cy="12" r="9" fill="none" stroke="#F1E4DE" strokeWidth="3" />
      <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="#D61F45" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner size={32} />
    </div>
  );
}

export function Empty({ title, text, action }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-brand">
        <Icon name="box" size={28} />
      </div>
      <h3 className="text-lg font-bold">{title}</h3>
      {text && <p className="max-w-sm text-ink-muted">{text}</p>}
      {action}
    </div>
  );
}

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, cls: "bg-[#F4F1F5]" };
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${s.cls}`}>{s.label}</span>;
}

export function Modal({ open, onClose, children, label, wide = false }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-0 sm:items-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-label={label} onMouseDown={(e) => e.stopPropagation()}
            className={`max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-white sm:rounded-[28px] ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", damping: 26, stiffness: 300 }}>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Stars({ value = 0, size = 14 }) {
  return (
    <span className="inline-flex text-amber" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} fill={i <= Math.round(value) ? "currentColor" : "none"} />
      ))}
    </span>
  );
}
