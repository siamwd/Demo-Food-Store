import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { PageLoader } from "../../components/ui";
import { api } from "../../lib/api";

export default function CmsPage() {
  const { slug } = useParams();
  const { data, isLoading, error } = useQuery({ queryKey: ["page", slug], queryFn: () => api.get(`/pages/${slug}/`).then((r) => r.data) });
  if (isLoading) return <PageLoader />;
  if (error) return <div className="wrap py-24 text-center text-xl font-bold">Page not found</div>;
  return (
    <article className="wrap max-w-3xl py-14">
      <h1 className="mb-6 text-4xl font-extrabold tracking-tight">{data.title}</h1>
      <div className="whitespace-pre-line text-lg leading-relaxed text-ink-soft">{data.body}</div>
    </article>
  );
}
