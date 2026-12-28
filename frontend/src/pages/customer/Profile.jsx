import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { MapPicker } from "../../components/Maps";
import { api, errorText, list } from "../../lib/api";
import { useAuth } from "../../store/auth";

export default function Profile() {
  const { user, setUser } = useAuth();
  const qc = useQueryClient();
  const [me, setMe] = useState({ first_name: user.first_name, last_name: user.last_name, phone: user.phone });
  const [addr, setAddr] = useState(null);
  const [extra, setExtra] = useState({ label: "Home", apartment: "", phone: user.phone || "", note: "" });
  const addresses = useQuery({ queryKey: ["addresses"], queryFn: () => api.get("/auth/addresses/").then((r) => list(r.data)) });

  const save = useMutation({
    mutationFn: () => api.patch("/auth/me/", me),
    onSuccess: (r) => { setUser(r.data); toast.success("Profile saved"); },
    onError: (e) => toast.error(errorText(e)),
  });
  const addAddress = useMutation({
    mutationFn: () => api.post("/auth/addresses/", { ...extra, line: addr.line, lat: addr.lat, lng: addr.lng }),
    onSuccess: () => { toast.success("Address saved"); setAddr(null); qc.invalidateQueries({ queryKey: ["addresses"] }); },
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/auth/addresses/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["addresses"] }),
  });
  const makeDefault = useMutation({
    mutationFn: (id) => api.patch(`/auth/addresses/${id}/`, { is_default: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["addresses"] }),
  });

  return (
    <div className="wrap flex flex-wrap gap-7 pb-24 pt-9">
      <section className="card flex flex-[1_1_320px] flex-col gap-4 self-start rounded-3xl p-7">
        <h1 className="text-2xl font-extrabold">Profile</h1>
        <p className="text-sm text-ink-muted">{user.email}</p>
        <label className="label">First name<input className="input" value={me.first_name} onChange={(e) => setMe({ ...me, first_name: e.target.value })} /></label>
        <label className="label">Last name<input className="input" value={me.last_name} onChange={(e) => setMe({ ...me, last_name: e.target.value })} /></label>
        <label className="label">Mobile number<input className="input" value={me.phone} onChange={(e) => setMe({ ...me, phone: e.target.value })} /></label>
        <button className="btn-ink" onClick={() => save.mutate()} disabled={save.isPending}>Save profile</button>
      </section>
      <section className="card flex flex-[2_1_480px] flex-col gap-4 rounded-3xl p-7">
        <h2 className="text-2xl font-extrabold">Saved addresses</h2>
        {(addresses.data || []).map((a) => (
          <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-line p-4">
            <div><b>{a.label}</b>{a.is_default && <span className="ml-2 rounded-full bg-ok-soft px-2 py-0.5 text-xs font-bold text-ok">Default</span>}<div className="text-sm text-ink-muted">{a.line}{a.apartment && ` · ${a.apartment}`}</div></div>
            <div className="flex gap-3 text-sm font-bold">
              {!a.is_default && <button className="text-ink" onClick={() => makeDefault.mutate(a.id)}>Make default</button>}
              <button className="text-brand" onClick={() => remove.mutate(a.id)}>Delete</button>
            </div>
          </div>
        ))}
        <h3 className="mt-2 font-bold">Add a new address</h3>
        <MapPicker value={addr} onChange={setAddr} height={220} />
        <div className="flex flex-wrap gap-3">
          <label className="label min-w-[140px] flex-1">Label<input className="input" value={extra.label} onChange={(e) => setExtra({ ...extra, label: e.target.value })} /></label>
          <label className="label min-w-[140px] flex-1">Apartment<input className="input" value={extra.apartment} onChange={(e) => setExtra({ ...extra, apartment: e.target.value })} /></label>
          <label className="label min-w-[160px] flex-1">Phone<input className="input" value={extra.phone} onChange={(e) => setExtra({ ...extra, phone: e.target.value })} /></label>
        </div>
        <button className="btn-brand self-start" disabled={!addr?.line || !addr?.lat || addAddress.isPending} onClick={() => addAddress.mutate()}>Save address</button>
      </section>
    </div>
  );
}
