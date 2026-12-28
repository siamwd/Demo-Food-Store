import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { homeFor, useAuth } from "../store/auth";
import { useCart } from "../store/cart";
import { useSite } from "../lib/hooks";
import { Icon, Logo } from "./ui";

export default function Navbar() {
  const { user, logout } = useAuth();
  const count = useCart((s) => s.count());
  const address = useCart((s) => s.address);
  const setOpen = useCart((s) => s.setOpen);
  const { data: site } = useSite();
  const [menu, setMenu] = useState(false);
  const nav = useNavigate();
  const links = [
    ["/menu", "Menu"],
    ["/#offers", "Offers"],
    ...(site?.settings?.multi_branch ? [["/#branches", "Branches"]] : []),
    ["/orders", "My orders"],
    ["/contact", "Help"],
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-ink-line bg-cream/90 backdrop-blur-md">
      <div className="wrap flex h-[72px] items-center gap-4">
        <Link to="/" aria-label="Demo Store home"><Logo /></Link>
        <Link to="/checkout" className="hidden h-11 max-w-[220px] items-center gap-2 truncate rounded-full border border-[#E9D9D2] bg-white px-4 text-sm font-semibold md:flex">
          <Icon name="pin" size={16} className="shrink-0 text-brand" />
          <span className="truncate">{address?.line || "Set delivery address"}</span>
        </Link>
        <nav className="ml-auto hidden items-center gap-7 text-[15px] font-semibold lg:flex">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => (isActive && !to.includes("#") ? "text-brand" : "hover:text-brand")}>{label}</NavLink>
          ))}
        </nav>
        <button onClick={() => setOpen(true)} aria-label={`Cart, ${count} items`}
          className="relative ml-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#E9D9D2] bg-white lg:ml-0">
          <Icon name="cart" />
          {count > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-brand px-1.5 py-0.5 text-[11px] font-bold text-white">{count}</span>}
        </button>
        {user ? (
          <div className="relative">
            <button onClick={() => setMenu(!menu)} className="flex h-11 items-center gap-2 rounded-full bg-ink pl-1 pr-4 text-sm font-bold text-white" aria-expanded={menu}>
              {user.avatar_url ? <img src={user.avatar_url} alt="" className="h-9 w-9 rounded-full" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand">{user.full_name?.[0]?.toUpperCase()}</span>}
              <span className="hidden sm:inline">{user.first_name || "Account"}</span>
            </button>
            {menu && (
              <div className="absolute right-0 top-14 w-56 overflow-hidden rounded-2xl border border-ink-line bg-white py-2 shadow-soft" onMouseLeave={() => setMenu(false)}>
                {user.role !== "customer" && <Link className="block px-4 py-3 font-semibold hover:bg-cream" to={homeFor(user.role)}>My dashboard</Link>}
                <Link className="block px-4 py-3 hover:bg-cream" to="/orders" onClick={() => setMenu(false)}>My orders</Link>
                <Link className="block px-4 py-3 hover:bg-cream" to="/profile" onClick={() => setMenu(false)}>Profile &amp; addresses</Link>
                <button className="block w-full px-4 py-3 text-left text-brand hover:bg-cream" onClick={() => { logout(); setMenu(false); nav("/"); }}>Sign out</button>
              </div>
            )}
          </div>
        ) : (
          <Link to="/login" className="btn-ink rounded-full">Sign in</Link>
        )}
      </div>
      <nav className="wrap flex gap-5 overflow-x-auto pb-3 text-sm font-semibold lg:hidden">
        {links.map(([to, label]) => <Link key={to} to={to} className="whitespace-nowrap">{label}</Link>)}
      </nav>
    </header>
  );
}
