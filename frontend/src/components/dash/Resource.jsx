import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { api, errorText } from "../../lib/api";
import { useDebounced } from "../../lib/hooks";
import { Icon, Modal, Spinner } from "../ui";
import { PageHead } from "./DashLayout";

/**
 * Generic list + create/edit/delete screen driven by a config:
 * { title, endpoint, columns: [{key,label,render?}], fields: [{name,label,type,options?,help?}], filters?, create?, remove? }
 */
export default function Resource({ cfg }) {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({});
  const [editing, setEditing] = useState(null); // {} for new, row for edit
  const q = useDebounced(search);
  const key = [cfg.endpoint, page, q, filters];
  const { data, isLoading, isFetching } = useQuery({
    queryKey: key,
    placeholderData: keepPreviousData,
    queryFn: () => api.get(cfg.endpoint, { params: { page, search: q || undefined, ...filters } }).then((r) => r.data),
  });
  const rows = Array.isArray(data) ? data : data?.results || [];
  const count = Array.isArray(data) ? rows.length : data?.count || 0;
  const pages = Array.isArray(data) ? 1 : Math.ceil(count / 20);

  const remove = useMutation({
    mutationFn: (row) => api.delete(`${cfg.endpoint}${row[cfg.idKey || "id"]}/`),
    onSuccess: () => { toast.success("Removed"); qc.invalidateQueries({ queryKey: [cfg.endpoint] }); },
    onError: (e) => toast.error(errorText(e)),
  });

  return (
    <>
      <PageHead title={cfg.title} sub={`${count} total`}>
        {cfg.search !== false && (
          <label className="flex h-11 items-center gap-2 rounded-xl border border-[#ECE6EE] bg-white px-3">
            <Icon name="search" size={16} className="text-ink-muted" /><span className="sr-only">Search</span>
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search…" className="w-44 bg-transparent text-sm outline-none" />
          </label>
        )}
        {(cfg.filters || []).map((f) => (
          <select key={f.name} aria-label={f.label} value={filters[f.name] ?? ""} onChange={(e) => { setFilters({ ...filters, [f.name]: e.target.value || undefined }); setPage(1); }}
            className="h-11 rounded-xl border border-[#ECE6EE] bg-white px-3 text-sm font-semibold">
            <option value="">{f.label}: all</option>
            {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        ))}
        {cfg.create !== false && cfg.fields && <button className="btn-brand h-11" onClick={() => setEditing({})}><Icon name="plus" size={16} />Add new</button>}
      </PageHead>
      <div className="dash-card overflow-x-auto p-2">
        {isLoading ? <div className="p-10 text-center"><Spinner /></div> : (
          <table className="table min-w-[640px]">
            <thead><tr>{cfg.columns.map((c) => <th key={c.key} scope="col">{c.label}</th>)}{(cfg.fields || cfg.remove !== false) && <th scope="col">Actions</th>}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r[cfg.idKey || "id"]} className={isFetching ? "opacity-60" : ""}>
                  {cfg.columns.map((c) => <td key={c.key}>{c.render ? c.render(r) : String(r[c.key] ?? "—")}</td>)}
                  <td className="whitespace-nowrap text-sm font-bold">
                    {cfg.fields && cfg.edit !== false && <button className="text-ink" onClick={() => setEditing(r)}>Edit</button>}
                    {cfg.remove !== false && <> · <button className="text-brand" onClick={() => window.confirm("Remove this item?") && remove.mutate(r)}>{cfg.removeLabel || "Delete"}</button></>}
                    {cfg.extraActions?.(r)}
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={cfg.columns.length + 1} className="py-10 text-center text-ink-muted">Nothing here yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-sm">
          <button className="btn-ghost h-10" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button className="btn-ghost h-10" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
      {cfg.fields && <ResourceForm cfg={cfg} row={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

export function ResourceForm({ cfg, row, onClose }) {
  const qc = useQueryClient();
  const isNew = row && !row[cfg.idKey || "id"];
  const [vals, setVals] = useState({});
  const [files, setFiles] = useState({});
  const current = (f) => (f.name in vals ? vals[f.name] : row?.[f.name] ?? f.default ?? (f.type === "bool" ? false : ""));

  const save = useMutation({
    mutationFn: () => {
      const body = {};
      cfg.fields.forEach((f) => {
        if (f.type === "image" || f.readOnly) return;
        let v = current(f);
        if (f.type === "json") v = typeof v === "string" ? JSON.parse(v || "[]") : v;
        if ((f.type === "number" || f.type === "select" || f.type === "datetime") && v === "") v = null;
        body[f.name] = v;
      });
      const url = isNew ? cfg.endpoint : `${cfg.endpoint}${row[cfg.idKey || "id"]}/`;
      const method = isNew ? "post" : "patch";
      if (Object.keys(files).length) {
        const fd = new FormData();
        Object.entries(body).forEach(([k, v]) => v !== null && fd.append(k, typeof v === "object" ? JSON.stringify(v) : v));
        Object.entries(files).forEach(([k, v]) => fd.append(k, v));
        return api[method](url, fd);
      }
      return api[method](url, body);
    },
    onSuccess: () => {
      toast.success("Saved");
      qc.invalidateQueries({ queryKey: [cfg.endpoint] });
      cfg.onSaved?.();
      setVals({}); setFiles({}); onClose();
    },
    onError: (e) => toast.error(e instanceof SyntaxError ? "Options must be valid JSON." : errorText(e)),
  });

  const set = (name, v) => setVals({ ...vals, [name]: v });
  return (
    <Modal open={!!row} onClose={() => { setVals({}); setFiles({}); onClose(); }} label={cfg.title} wide>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="flex flex-col gap-4 p-7">
        <h2 className="text-xl font-extrabold">{isNew ? "Add" : "Edit"} {cfg.singular || cfg.title.toLowerCase()}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {cfg.fields.map((f) => {
            const v = current(f);
            const full = ["textarea", "json"].includes(f.type) ? "sm:col-span-2" : "";
            if (f.type === "bool") {
              return (
                <label key={f.name} className="flex min-h-[48px] items-center gap-3 font-semibold">
                  <input type="checkbox" className="h-5 w-5 accent-brand" checked={!!v} onChange={(e) => set(f.name, e.target.checked)} />{f.label}
                </label>
              );
            }
            return (
              <label key={f.name} className={`label ${full}`}>
                {f.label}
                {f.type === "select" ? (
                  <select className="input" value={v ?? ""} required={f.required} onChange={(e) => set(f.name, e.target.value)}>
                    <option value="">—</option>
                    {(typeof f.options === "function" ? f.options() : f.options).map(([ov, ol]) => <option key={ov} value={ov}>{ol}</option>)}
                  </select>
                ) : f.type === "textarea" ? (
                  <textarea className="input h-auto py-3" rows={4} value={v} onChange={(e) => set(f.name, e.target.value)} />
                ) : f.type === "json" ? (
                  <textarea className="input h-auto py-3 font-mono text-sm" rows={3} value={typeof v === "string" ? v : JSON.stringify(v)} onChange={(e) => set(f.name, e.target.value)} />
                ) : f.type === "image" ? (
                  <input className="input pt-2.5" type="file" accept="image/*" onChange={(e) => setFiles({ ...files, [f.name]: e.target.files[0] })} />
                ) : (
                  <input className="input" type={f.type === "datetime" ? "datetime-local" : f.type || "text"} step={f.type === "number" ? "any" : undefined}
                    required={f.required} readOnly={f.readOnly}
                    value={f.type === "datetime" && v ? String(v).slice(0, 16) : f.type === "time" && v ? String(v).slice(0, 5) : v ?? ""}
                    onChange={(e) => set(f.name, e.target.value)} />
                )}
                {f.help && <span className="text-xs font-normal text-ink-muted">{f.help}</span>}
              </label>
            );
          })}
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-brand" disabled={save.isPending}>{save.isPending && <Spinner size={16} />}Save</button>
        </div>
      </form>
    </Modal>
  );
}

export const yesNo = (v) => (v ? <span className="font-bold text-ok">Yes</span> : <span className="text-ink-muted">No</span>);
