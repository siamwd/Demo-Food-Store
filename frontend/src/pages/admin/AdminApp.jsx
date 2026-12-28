import { useQuery } from "@tanstack/react-query";
import { Route, Routes } from "react-router-dom";
import DashLayout from "../../components/dash/DashLayout";
import Resource, { yesNo } from "../../components/dash/Resource";
import { StatusBadge } from "../../components/ui";
import { api, list } from "../../lib/api";
import { dateTime, taka } from "../../lib/format";
import AdminOrders from "./AdminOrders";
import Overview from "./Overview";
import SiteSettings from "./SiteSettings";

function useLookups() {
  const cats = useQuery({ queryKey: ["admin-cats-all"], queryFn: () => api.get("/admin/categories/", { params: { page_size: 100 } }).then((r) => list(r.data)) });
  const branches = useQuery({ queryKey: ["admin-branches-all"], queryFn: () => api.get("/admin/branches/", { params: { page_size: 100 } }).then((r) => list(r.data)) });
  const managers = useQuery({ queryKey: ["admin-managers"], queryFn: () => api.get("/admin/users/", { params: { role: "branch_manager", page_size: 100 } }).then((r) => list(r.data)) });
  return {
    cats: () => (cats.data || []).map((c) => [c.id, c.name]),
    branches: () => (branches.data || []).map((b) => [b.id, b.name]),
    managers: () => (managers.data || []).map((u) => [u.id, `${u.full_name} (${u.email})`]),
  };
}

const TAG_OPTIONS = [["", "None"], ["offer", "Offer"], ["free_delivery", "Free delivery"], ["bogo", "Buy 1 get 1"], ["new", "New"], ["bestseller", "Bestseller"]];

export default function AdminApp() {
  const L = useLookups();
  const live = useQuery({ queryKey: ["admin-live-count"], refetchInterval: 15000, queryFn: () => api.get("/admin/orders/", { params: { status: "placed", page_size: 1 } }).then((r) => r.data.count) });

  const R = {
    branches: {
      title: "Branches", singular: "branch", endpoint: "/admin/branches/", removeLabel: "Close",
      columns: [
        { key: "name", label: "Branch" }, { key: "area", label: "Area" },
        { key: "hours", label: "Hours", render: (r) => `${r.opens_at.slice(0, 5)} – ${r.closes_at.slice(0, 5)}` },
        { key: "is_open", label: "Open now", render: (r) => yesNo(r.is_open) },
        { key: "delivery_radius_km", label: "Radius (km)" }, { key: "manager_email", label: "Manager" },
      ],
      fields: [
        { name: "name", label: "Name", required: true }, { name: "area", label: "Area" },
        { name: "address", label: "Address", required: true }, { name: "phone", label: "Phone" },
        { name: "lat", label: "Latitude", type: "number", required: true, help: "Right-click the branch in Google Maps to copy coordinates" },
        { name: "lng", label: "Longitude", type: "number", required: true },
        { name: "opens_at", label: "Opens at", type: "time" }, { name: "closes_at", label: "Closes at", type: "time" },
        { name: "delivery_radius_km", label: "Delivery radius (km)", type: "number" }, { name: "avg_prep_minutes", label: "Avg. prep minutes", type: "number" },
        { name: "manager", label: "Branch manager", type: "select", options: L.managers },
        { name: "slug", label: "URL slug", required: true, help: "e.g. gulshan" },
        { name: "image", label: "Photo", type: "image" },
        { name: "is_active", label: "Active", type: "bool", default: true }, { name: "is_paused", label: "Paused (not taking orders)", type: "bool" },
      ],
    },
    categories: {
      title: "Categories", singular: "category", endpoint: "/admin/categories/",
      columns: [{ key: "name", label: "Name" }, { key: "item_count", label: "Items" }, { key: "sort_order", label: "Order" }, { key: "is_active", label: "Active", render: (r) => yesNo(r.is_active) }],
      fields: [
        { name: "name", label: "Name", required: true }, { name: "color", label: "Tile colour", type: "color", default: "#FFE0CC" },
        { name: "sort_order", label: "Sort order", type: "number", default: 0 }, { name: "image", label: "Image", type: "image" },
        { name: "is_active", label: "Active", type: "bool", default: true },
      ],
    },
    foods: {
      title: "Food items", singular: "food item", endpoint: "/admin/foods/", removeLabel: "Archive",
      filters: [{ name: "is_active", label: "Status", options: [["true", "Active"], ["false", "Archived"]] }],
      columns: [
        { key: "name", label: "Name", render: (r) => <span className="font-semibold">{r.name}</span> }, { key: "category_name", label: "Category" },
        { key: "price", label: "Price", render: (r) => taka(r.price) }, { key: "tag", label: "Tag", render: (r) => r.tag || "—" },
        { key: "rating_avg", label: "Rating" }, { key: "sold_count", label: "Sold" }, { key: "is_active", label: "Active", render: (r) => yesNo(r.is_active) },
      ],
      fields: [
        { name: "name", label: "Name", required: true }, { name: "category", label: "Category", type: "select", options: L.cats, required: true },
        { name: "price", label: "Price (৳)", type: "number", required: true }, { name: "old_price", label: "Old price (shows strikethrough)", type: "number" },
        { name: "tag", label: "Badge", type: "select", options: TAG_OPTIONS }, { name: "prep_minutes", label: "Prep minutes", type: "number", default: 15 },
        { name: "description", label: "Description", type: "textarea" },
        { name: "options", label: "Options (JSON)", type: "json", default: "[]", help: 'e.g. [{"name": "Regular", "price": 0}, {"name": "Large", "price": 120}]' },
        { name: "image", label: "Photo", type: "image" }, { name: "color", label: "Placeholder colour", type: "color", default: "#F7D3C4" },
        { name: "is_veg", label: "Vegetarian", type: "bool" }, { name: "is_spicy", label: "Spicy", type: "bool" }, { name: "is_active", label: "Active", type: "bool", default: true },
      ],
    },
    customers: {
      title: "Customers", endpoint: "/admin/users/", create: false, removeLabel: "Deactivate",
      filters: [{ name: "role", label: "Role", options: [["customer", "Customer"], ["branch_manager", "Branch manager"], ["rider", "Rider"], ["admin", "Admin"]] }],
      columns: [
        { key: "full_name", label: "Name" }, { key: "email", label: "Email" }, { key: "phone", label: "Phone" }, { key: "role", label: "Role" },
        { key: "order_count", label: "Orders" }, { key: "date_joined", label: "Joined", render: (r) => dateTime(r.date_joined) }, { key: "is_active", label: "Active", render: (r) => yesNo(r.is_active) },
      ],
      fields: [
        { name: "first_name", label: "First name" }, { name: "last_name", label: "Last name" }, { name: "phone", label: "Phone" },
        { name: "role", label: "Role", type: "select", options: [["customer", "Customer"], ["branch_manager", "Branch manager"], ["admin", "Admin"]] },
        { name: "is_active", label: "Active", type: "bool" },
      ],
    },
    staff: {
      title: "Staff accounts", singular: "staff account", endpoint: "/admin/users/", remove: false, search: true,
      filters: [{ name: "role", label: "Role", options: [["branch_manager", "Branch manager"], ["admin", "Admin"]] }],
      columns: [{ key: "full_name", label: "Name" }, { key: "email", label: "Email" }, { key: "role", label: "Role" }, { key: "is_active", label: "Active", render: (r) => yesNo(r.is_active) }],
      fields: [
        { name: "email", label: "Email", type: "email", required: true }, { name: "password", label: "Password (leave empty to keep)", type: "password" },
        { name: "first_name", label: "First name" }, { name: "last_name", label: "Last name" }, { name: "phone", label: "Phone" },
        { name: "role", label: "Role", type: "select", options: [["branch_manager", "Branch manager"], ["admin", "Admin"]], required: true },
        { name: "is_active", label: "Active", type: "bool", default: true },
      ],
    },
    riders: {
      title: "Riders", singular: "rider", endpoint: "/admin/riders/", removeLabel: "Deactivate",
      filters: [{ name: "is_online", label: "Online", options: [["true", "Online"], ["false", "Offline"]] }],
      columns: [
        { key: "name", label: "Name" }, { key: "phone", label: "Phone" }, { key: "vehicle", label: "Vehicle" }, { key: "plate_number", label: "Plate" },
        { key: "is_online", label: "Online", render: (r) => yesNo(r.is_online) }, { key: "rating_avg", label: "Rating" }, { key: "last_seen", label: "Last seen", render: (r) => dateTime(r.last_seen) },
      ],
      fields: [
        { name: "email", label: "Email (new riders)", type: "email" }, { name: "password", label: "Password (new riders)", type: "password" },
        { name: "first_name", label: "First name" }, { name: "phone", label: "Phone" },
        { name: "vehicle", label: "Vehicle", type: "select", options: [["motorbike", "Motorbike"], ["bicycle", "Bicycle"], ["walk", "On foot"]] },
        { name: "plate_number", label: "Plate number" }, { name: "home_branch", label: "Home branch", type: "select", options: L.branches },
      ],
    },
    rules: {
      title: "Delivery charges", singular: "delivery rule", endpoint: "/admin/delivery-rules/", search: false,
      columns: [
        { key: "min_km", label: "From (km)" }, { key: "max_km", label: "To (km)", render: (r) => r.max_km ?? "and above" },
        { key: "base_fee", label: "Base fee", render: (r) => taka(r.base_fee) }, { key: "per_km_fee", label: "Per extra km", render: (r) => taka(r.per_km_fee) },
        { key: "is_active", label: "Active", render: (r) => yesNo(r.is_active) },
      ],
      fields: [
        { name: "min_km", label: "From km", type: "number", required: true }, { name: "max_km", label: "To km (empty = no limit)", type: "number" },
        { name: "base_fee", label: "Base fee (৳)", type: "number", required: true }, { name: "per_km_fee", label: "Per km above 'from' (৳)", type: "number", default: 0 },
        { name: "is_active", label: "Active", type: "bool", default: true },
      ],
    },
    coupons: {
      title: "Coupons & discounts", singular: "coupon", endpoint: "/admin/coupons/",
      columns: [
        { key: "code", label: "Code", render: (r) => <b className="tracking-wider">{r.code}</b> }, { key: "kind", label: "Type" },
        { key: "value", label: "Value", render: (r) => (r.kind === "percent" ? `${Number(r.value)}%` : r.kind === "fixed" ? taka(r.value) : "Free delivery") },
        { key: "min_order", label: "Min order", render: (r) => taka(r.min_order) }, { key: "used_count", label: "Used" },
        { key: "valid_to", label: "Ends", render: (r) => (r.valid_to ? dateTime(r.valid_to) : "No end") }, { key: "is_active", label: "Active", render: (r) => yesNo(r.is_active) },
      ],
      fields: [
        { name: "code", label: "Code", required: true }, { name: "description", label: "Description" },
        { name: "kind", label: "Type", type: "select", options: [["percent", "Percent"], ["fixed", "Fixed amount"], ["free_delivery", "Free delivery"]], required: true },
        { name: "value", label: "Value", type: "number", default: 0 }, { name: "max_discount", label: "Max discount (৳)", type: "number" },
        { name: "min_order", label: "Min order (৳)", type: "number", default: 0 }, { name: "usage_limit", label: "Total uses (empty = unlimited)", type: "number" },
        { name: "per_user_limit", label: "Uses per customer", type: "number", default: 1 },
        { name: "valid_from", label: "Starts", type: "datetime" }, { name: "valid_to", label: "Ends", type: "datetime" },
        { name: "first_order_only", label: "First order only", type: "bool" }, { name: "is_active", label: "Active", type: "bool", default: true },
      ],
    },
    payments: {
      title: "Payments", endpoint: "/admin/payments/", create: false, remove: false,
      filters: [
        { name: "method", label: "Method", options: [["bkash", "bKash"], ["nagad", "Nagad"], ["rocket", "Rocket"], ["card", "Card"]] },
        { name: "status", label: "Status", options: [["success", "Success"], ["failed", "Failed"], ["initiated", "Initiated"], ["cancelled", "Cancelled"], ["refunded", "Refunded"]] },
      ],
      columns: [
        { key: "order_code", label: "Order" }, { key: "customer", label: "Customer" }, { key: "method", label: "Method" }, { key: "gateway", label: "Gateway" },
        { key: "amount", label: "Amount", render: (r) => taka(r.amount) }, { key: "status", label: "Status" }, { key: "transaction_id", label: "Txn ID" },
        { key: "created_at", label: "Time", render: (r) => dateTime(r.created_at) },
      ],
    },
    banners: {
      title: "Banners & offers", singular: "banner", endpoint: "/admin/banners/", search: false,
      columns: [{ key: "title", label: "Title" }, { key: "placement", label: "Placement" }, { key: "theme", label: "Colour" }, { key: "sort_order", label: "Order" }, { key: "is_active", label: "Active", render: (r) => yesNo(r.is_active) }],
      fields: [
        { name: "eyebrow", label: "Small label" }, { name: "title", label: "Title", required: true }, { name: "subtitle", label: "Subtitle" },
        { name: "cta_text", label: "Button text" }, { name: "cta_link", label: "Button link", help: "e.g. /menu?category=burgers" },
        { name: "theme", label: "Colour", type: "select", options: [["dark", "Dark"], ["brand", "Brand red"], ["amber", "Amber"]] },
        { name: "placement", label: "Placement", type: "select", options: [["offer", "Offer strip"], ["hero", "Hero"]] },
        { name: "sort_order", label: "Order", type: "number", default: 0 }, { name: "image", label: "Image", type: "image" }, { name: "is_active", label: "Active", type: "bool", default: true },
      ],
    },
    pages: {
      title: "Pages", singular: "page", endpoint: "/admin/pages/",
      columns: [{ key: "title", label: "Title" }, { key: "slug", label: "URL", render: (r) => `/page/${r.slug}` }, { key: "is_published", label: "Published", render: (r) => yesNo(r.is_published) }],
      fields: [{ name: "title", label: "Title", required: true }, { name: "slug", label: "Slug", required: true }, { name: "body", label: "Content", type: "textarea" }, { name: "is_published", label: "Published", type: "bool", default: true }],
    },
    messages: {
      title: "Contact messages", singular: "message", endpoint: "/admin/messages/", create: false,
      filters: [{ name: "is_resolved", label: "Resolved", options: [["false", "Open"], ["true", "Resolved"]] }],
      columns: [
        { key: "name", label: "Name" }, { key: "email", label: "Email" }, { key: "subject", label: "Subject" },
        { key: "message", label: "Message", render: (r) => <span className="line-clamp-2 max-w-xs">{r.message}</span> },
        { key: "created_at", label: "Received", render: (r) => dateTime(r.created_at) }, { key: "is_resolved", label: "Resolved", render: (r) => yesNo(r.is_resolved) },
      ],
      fields: [{ name: "is_resolved", label: "Mark as resolved", type: "bool" }],
    },
    reviews: {
      title: "Customer reviews", singular: "review", endpoint: "/admin/reviews/", create: false,
      columns: [
        { key: "customer_name", label: "Customer" }, { key: "branch_name", label: "Branch" }, { key: "rating", label: "Rating", render: (r) => "★".repeat(r.rating) },
        { key: "comment", label: "Comment", render: (r) => <span className="line-clamp-2 max-w-xs">{r.comment}</span> },
        { key: "is_published", label: "Published", render: (r) => yesNo(r.is_published) },
      ],
      fields: [{ name: "is_published", label: "Show on website", type: "bool" }],
    },
  };

  return (
    <Routes>
      <Route element={<DashLayout badge="ADMIN" title="Admin" nav={[
        ["/admin", "Overview & analytics"], ["/admin/orders", "Orders", live.data], ["/admin/branches", "Branches"], ["/admin/foods", "Food items"],
        ["/admin/categories", "Categories"], ["/admin/customers", "Customers"], ["/admin/riders", "Riders"], ["/admin/staff", "Staff accounts"],
        ["/admin/delivery", "Delivery charges"], ["/admin/coupons", "Coupons & discounts"], ["/admin/payments", "Payments"],
        ["/admin/banners", "Banners & offers"], ["/admin/pages", "Pages"], ["/admin/reviews", "Reviews"], ["/admin/messages", "Messages"], ["/admin/settings", "Website settings"],
      ]} />}>
        <Route index element={<Overview />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="branches" element={<Resource cfg={R.branches} />} />
        <Route path="foods" element={<Resource cfg={R.foods} />} />
        <Route path="categories" element={<Resource cfg={R.categories} />} />
        <Route path="customers" element={<Resource cfg={R.customers} />} />
        <Route path="riders" element={<Resource cfg={R.riders} />} />
        <Route path="staff" element={<Resource cfg={R.staff} />} />
        <Route path="delivery" element={<Resource cfg={R.rules} />} />
        <Route path="coupons" element={<Resource cfg={R.coupons} />} />
        <Route path="payments" element={<Resource cfg={R.payments} />} />
        <Route path="banners" element={<Resource cfg={R.banners} />} />
        <Route path="pages" element={<Resource cfg={R.pages} />} />
        <Route path="reviews" element={<Resource cfg={R.reviews} />} />
        <Route path="messages" element={<Resource cfg={R.messages} />} />
        <Route path="settings" element={<SiteSettings />} />
      </Route>
    </Routes>
  );
}

export { StatusBadge };
