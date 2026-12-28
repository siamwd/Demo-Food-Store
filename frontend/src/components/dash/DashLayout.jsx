import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../store/auth";
import { Icon, Logo } from "../ui";

/** Shared shell for the admin and branch dashboards. */
export default function DashLayout({ badge, title, nav }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const go = useNavigate();
  return (
    <div className="flex min-h-screen bg-[#F6F3F5]">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[250px] flex-col gap-1 bg-ink p-4 transition-transform lg:static lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <Link to="/" className="mb-5 flex items-center gap-2 px-2 pt-2">
          <Logo light /><span className="text-xs font-bold text-[#FF8FA6]">{badge}</span>
        </Link>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto" aria-label={title}>
          {nav.map(([to, label, count]) => (
            <NavLink key={to} to={to} end onClick={() => setOpen(false)}
              className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${isActive ? "bg-[#2C2433] text-white" : "text-[#CFC8D4] hover:text-white"}`}>
              {label}
              {count > 0 && <span className="ml-auto rounded-full bg-brand px-2 py-0.5 text-[11px] text-white">{count}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-[#2E2634] pt-3 text-sm text-[#CFC8D4]">
          <div className="truncate px-2 font-semibold text-white">{user?.full_name}</div>
          <div className="truncate px-2 text-xs">{user?.email}</div>
          <button onClick={() => { logout(); go("/login"); }} className="mt-2 flex w-full items-center gap-2 rounded-xl px-2 py-2 hover:text-white">
            <Icon name="logout" size={16} /> Sign out
          </button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-ink/40 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-[#ECE6EE] bg-white/90 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="flex h-11 w-11 items-center justify-center"><Icon name="menu" /></button>
          <b>{title}</b>
        </header>
        <main className="p-4 sm:p-8"><Outlet /></main>
      </div>
    </div>
  );
}

export function PageHead({ title, sub, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-extrabold tracking-tight">{title}</h1>
        {sub && <p className="text-sm text-ink-muted">{sub}</p>}
      </div>
      <div className="flex flex-wrap gap-2.5">{children}</div>
    </div>
  );
}

export function Kpi({ label, value, note, tone }) {
  return (
    <div className="dash-card flex min-w-[180px] flex-1 flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-ink-muted">{label}</span>
      <span className="text-[28px] font-extrabold tracking-tight">{value}</span>
      {note != null && <span className={`text-[13px] font-bold ${tone === "up" ? "text-ok" : tone === "down" ? "text-[#B3261E]" : "text-ink-muted"}`}>{note}</span>}
    </div>
  );
}
