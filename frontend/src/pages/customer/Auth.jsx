import { useState } from "react";
import toast from "react-hot-toast";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import GoogleButton from "../../components/GoogleButton";
import { Logo, Spinner } from "../../components/ui";
import { api, errorText } from "../../lib/api";
import { homeFor, useAuth } from "../../store/auth";

export default function Auth({ mode }) {
  const [params] = useSearchParams();
  const next = params.get("next");
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ first_name: "", last_name: "", email: "", phone: "", password: "" });
  const isLogin = mode === "login";

  if (user) return <Navigate to={next || homeFor(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post(isLogin ? "/auth/login/" : "/auth/register/", isLogin ? { email: f.email, password: f.password } : f);
      login(data);
      toast.success(isLogin ? `Welcome back, ${data.user.first_name || ""}` : "Account created!");
      nav(next || homeFor(data.user.role), { replace: true });
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  const field = (k, label, type = "text", extra = {}) => (
    <label className="label">{label}<input className="input" type={type} required value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} /></label>
  );

  return (
    <div className="wrap flex justify-center py-14">
      <div className="card w-full max-w-[440px] rounded-4xl p-8 shadow-soft sm:p-10">
        <Logo className="mb-6" />
        <h1 className="text-3xl font-extrabold tracking-tight">{isLogin ? "Sign in" : "Create your account"}</h1>
        <p className="mb-6 mt-1 text-ink-muted">{isLogin ? "Order faster and track every delivery." : "It takes less than a minute."}</p>
        <GoogleButton next={next} />
        <div className="my-6 flex items-center gap-3 text-xs font-bold text-ink-muted"><span className="h-px flex-1 bg-ink-line" />OR<span className="h-px flex-1 bg-ink-line" /></div>
        <form onSubmit={submit} className="flex flex-col gap-4">
          {!isLogin && (
            <div className="flex gap-3">
              {field("first_name", "First name", "text", { autoComplete: "given-name" })}
              <label className="label">Last name<input className="input" value={f.last_name} autoComplete="family-name" onChange={(e) => setF({ ...f, last_name: e.target.value })} /></label>
            </div>
          )}
          {field("email", "Email", "email", { autoComplete: "email" })}
          {!isLogin && field("phone", "Mobile number", "tel", { placeholder: "01XXXXXXXXX", autoComplete: "tel" })}
          {field("password", "Password", "password", { minLength: 8, autoComplete: isLogin ? "current-password" : "new-password" })}
          <button className="btn-brand mt-2 h-12" disabled={busy}>{busy && <Spinner size={16} />}{isLogin ? "Sign in" : "Create account"}</button>
        </form>
        <p className="mt-6 text-center text-sm">
          {isLogin ? "New to Demo Store? " : "Already have an account? "}
          <Link to={`${isLogin ? "/register" : "/login"}${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-bold text-brand">{isLogin ? "Create an account" : "Sign in"}</Link>
        </p>
      </div>
    </div>
  );
}
