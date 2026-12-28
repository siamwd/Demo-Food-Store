export const taka = (n) => `৳ ${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export const dateTime = (d) =>
  d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";

export const timeOnly = (d) => (d ? new Date(d).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" }) : "");

export const TAGS = {
  offer: { label: "OFFER", cls: "bg-brand" },
  free_delivery: { label: "FREE DELIVERY", cls: "bg-ink" },
  bogo: { label: "BUY 1 GET 1", cls: "bg-brand" },
  new: { label: "NEW", cls: "bg-ok" },
  bestseller: { label: "BESTSELLER", cls: "bg-amber-dark" },
};

export const STATUS = {
  pending_payment: { label: "Awaiting payment", cls: "bg-[#F4F1F5] text-ink-muted" },
  placed: { label: "New", cls: "bg-[#EAF0FB] text-[#1F4E9A]" },
  accepted: { label: "Accepted", cls: "bg-[#EAF0FB] text-[#1F4E9A]" },
  preparing: { label: "Preparing", cls: "bg-[#FFF4DC] text-amber-dark" },
  ready: { label: "Ready", cls: "bg-[#FFF4DC] text-amber-dark" },
  picked_up: { label: "On the way", cls: "bg-brand-tint text-brand-dark" },
  delivered: { label: "Delivered", cls: "bg-ok-soft text-ok" },
  rejected: { label: "Rejected", cls: "bg-[#F4F1F5] text-ink-muted" },
  cancelled: { label: "Cancelled", cls: "bg-[#F4F1F5] text-ink-muted" },
};

export const PAYMENT_METHODS = [
  { id: "cod", name: "Cash on delivery", sub: "Pay the rider", color: "#17131C" },
  { id: "bkash", name: "bKash", sub: "Wallet · instant", color: "#E2136E" },
  { id: "nagad", name: "Nagad", sub: "Wallet · instant", color: "#EC1C24" },
  { id: "rocket", name: "Rocket", sub: "DBBL mobile banking", color: "#8C3494" },
  { id: "card", name: "Card", sub: "Visa / Mastercard", color: "#1A1F71" },
];
