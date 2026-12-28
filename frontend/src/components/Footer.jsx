import { Link } from "react-router-dom";
import { useSite } from "../lib/hooks";
import { Logo } from "./ui";

export default function Footer() {
  const s = useSite().data?.settings || {};
  const badge = "rounded-lg border border-[#3A3140] px-2.5 py-1.5 text-xs font-bold";
  const fl = "block py-1 text-sm text-[#D9D3DD] hover:text-white";
  return (
    <footer className="mt-auto bg-ink text-white" id="contact">
      <div className="wrap flex flex-wrap gap-12 py-16">
        <div className="flex min-w-[260px] flex-[2] flex-col gap-4">
          <Logo light />
          <p className="max-w-sm leading-relaxed text-[#CFC8D4]">Freshly cooked at our own branches, delivered fast and tracked live.</p>
          <div className="flex flex-wrap gap-2">
            {["bKash", "Nagad", "Rocket", "VISA", "Mastercard", "Cash"].map((x) => <span key={x} className={badge}>{x}</span>)}
          </div>
        </div>
        <div className="min-w-[160px] flex-1">
          <strong className="mb-3 block">Company</strong>
          <Link className={fl} to="/page/about">About us</Link>
          <Link className={fl} to="/menu">Full menu</Link>
          <Link className={fl} to="/contact">Contact us</Link>
        </div>
        <div className="min-w-[160px] flex-1">
          <strong className="mb-3 block">Policies</strong>
          <Link className={fl} to="/page/terms">Terms</Link>
          <Link className={fl} to="/page/privacy">Privacy</Link>
          <Link className={fl} to="/page/refund">Refund policy</Link>
        </div>
        <div className="min-w-[200px] flex-1">
          <strong className="mb-3 block">Contact</strong>
          {s.hotline && <a className={fl} href={`tel:${s.hotline}`}>Hotline: {s.hotline}</a>}
          {s.support_email && <a className={fl} href={`mailto:${s.support_email}`}>{s.support_email}</a>}
          {s.office_address && <span className={fl}>{s.office_address}</span>}
        </div>
      </div>
      <div className="wrap flex flex-wrap justify-between gap-3 border-t border-[#2E2634] py-6 text-[13px] text-[#A39BAA]">
        <span>© {new Date().getFullYear()} {s.site_name || "Demo Store"}</span>
        <span>Made in Dhaka</span>
      </div>
    </footer>
  );
}
