import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Empty, PageLoader, StatusBadge } from "../../components/ui";
import { api, list } from "../../lib/api";
import { dateTime, taka } from "../../lib/format";
import { useCart } from "../../store/cart";

export default function Orders() {
  const { data, isLoading } = useQuery({ queryKey: ["my-orders"], queryFn: () => api.get("/orders/", { params: { page_size: 50 } }).then((r) => list(r.data)) });
  const add = useCart((s) => s.add);
  const setOpen = useCart((s) => s.setOpen);
  if (isLoading) return <PageLoader />;
  const reorder = (o) => {
    o.items.forEach((i) => i.food_item && add({ id: i.food_item, slug: i.food_slug, name: i.name, price: i.unit_price, options: [], color: "#F7D3C4" }, "", i.qty));
    setOpen(true);
  };
  return (
    <div className="wrap pb-24 pt-9">
      <h1 className="mb-6 text-4xl font-extrabold tracking-tight">My orders</h1>
      {!data.length ? (
        <Empty title="No orders yet" text="Your orders will show up here." action={<Link to="/menu" className="btn-brand">Order now</Link>} />
      ) : (
        <div className="card overflow-x-auto rounded-3xl">
          <table className="table min-w-[720px]">
            <thead><tr><th scope="col">Order</th><th scope="col">Branch</th><th scope="col">Date</th><th scope="col">Items</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              {data.map((o) => (
                <tr key={o.code}>
                  <th scope="row" className="px-3 text-left">#{o.code}</th>
                  <td>{o.branch_name}</td>
                  <td>{dateTime(o.created_at)}</td>
                  <td className="max-w-[220px] truncate">{o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</td>
                  <td className="font-bold">{taka(o.total)}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="whitespace-nowrap">
                    <Link to={`/orders/${o.code}`} className="font-bold text-brand">{["delivered", "cancelled", "rejected"].includes(o.status) ? "Details" : "Track"}</Link>
                    {o.status === "delivered" && <> · <button onClick={() => reorder(o)} className="font-bold text-brand">Reorder</button></>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
