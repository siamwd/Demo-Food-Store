import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { useSearchParams } from "react-router-dom";
import { Icon } from "../../components/ui";
import { api, errorText } from "../../lib/api";
import { useSite } from "../../lib/hooks";
import { useAuth } from "../../store/auth";

export default function Contact() {
  const [params] = useSearchParams();
  const user = useAuth((s) => s.user);
  const s = useSite().data?.settings || {};
  const blank = { name: user?.full_name || "", email: user?.email || "", phone: user?.phone || "", subject: params.get("subject") || "", message: "" };
  const [f, setF] = useState(blank);
  const send = useMutation({
    mutationFn: () => api.post("/contact/", f),
    onSuccess: (r) => { toast.success(r.data.detail); setF({ ...blank, message: "" }); },
    onError: (e) => toast.error(errorText(e)),
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="wrap flex flex-wrap gap-8 pb-24 pt-10">
      <div className="flex flex-[1_1_300px] flex-col gap-5">
        <h1 className="text-[44px] font-extrabold leading-tight tracking-tight">We're here to help</h1>
        <p className="text-lg text-ink-muted">Questions about an order, catering or joining as a rider? Send us a message.</p>
        {s.hotline && <a href={`tel:${s.hotline}`} className="card flex items-center gap-4 p-5"><Icon name="phone" className="text-brand" /><div><b>Hotline</b><div className="text-ink-muted">{s.hotline}</div></div></a>}
        {s.support_email && <a href={`mailto:${s.support_email}`} className="card flex items-center gap-4 p-5"><Icon name="user" className="text-brand" /><div><b>Email</b><div className="text-ink-muted">{s.support_email}</div></div></a>}
        {s.office_address && <div className="card flex items-center gap-4 p-5"><Icon name="pin" className="text-brand" /><div><b>Office</b><div className="text-ink-muted">{s.office_address}</div></div></div>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send.mutate(); }} className="card flex flex-[2_1_420px] flex-col gap-4 rounded-4xl p-8">
        <div className="flex flex-wrap gap-4">
          <label className="label min-w-[200px] flex-1">Name<input className="input" required value={f.name} onChange={set("name")} /></label>
          <label className="label min-w-[200px] flex-1">Email<input className="input" type="email" required value={f.email} onChange={set("email")} /></label>
        </div>
        <div className="flex flex-wrap gap-4">
          <label className="label min-w-[200px] flex-1">Phone<input className="input" value={f.phone} onChange={set("phone")} /></label>
          <label className="label min-w-[200px] flex-1">Subject<input className="input" value={f.subject} onChange={set("subject")} /></label>
        </div>
        <label className="label">Message<textarea className="input h-auto py-3" rows={6} required value={f.message} onChange={set("message")} /></label>
        <button className="btn-brand self-start" disabled={send.isPending}>Send message</button>
      </form>
    </div>
  );
}
