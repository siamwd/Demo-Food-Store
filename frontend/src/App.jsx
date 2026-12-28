import { lazy, Suspense, useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import CartDrawer from "./components/CartDrawer";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import { PageLoader } from "./components/ui";
import { api } from "./lib/api";
import { useAuth } from "./store/auth";
import Home from "./pages/customer/Home";

const Menu = lazy(() => import("./pages/customer/Menu"));
const Checkout = lazy(() => import("./pages/customer/Checkout"));
const Track = lazy(() => import("./pages/customer/Track"));
const Orders = lazy(() => import("./pages/customer/Orders"));
const Auth = lazy(() => import("./pages/customer/Auth"));
const Profile = lazy(() => import("./pages/customer/Profile"));
const Contact = lazy(() => import("./pages/customer/Contact"));
const CmsPage = lazy(() => import("./pages/customer/CmsPage"));
const PaymentMock = lazy(() => import("./pages/customer/PaymentMock"));
const PaymentResult = lazy(() => import("./pages/customer/PaymentResult"));
const AdminApp = lazy(() => import("./pages/admin/AdminApp"));
const BranchApp = lazy(() => import("./pages/branch/BranchApp"));
const RiderApp = lazy(() => import("./pages/rider/RiderApp"));

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) return el.scrollIntoView({ behavior: "smooth" });
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function CustomerLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<PageLoader />}><Outlet /></Suspense>
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
}

export function RequireRole({ roles, children }) {
  const user = useAuth((s) => s.user);
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { access, setUser } = useAuth();
  useEffect(() => {
    // keep the stored profile fresh (role changes, avatar, branch link)
    if (access) api.get("/auth/me/").then((r) => setUser(r.data)).catch(() => {});
  }, [access, setUser]);

  return (
    <>
      <ScrollManager />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<CustomerLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/menu" element={<Menu />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/page/:slug" element={<CmsPage />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/register" element={<Auth mode="register" />} />
            <Route path="/checkout" element={<RequireRole><Checkout /></RequireRole>} />
            <Route path="/orders" element={<RequireRole><Orders /></RequireRole>} />
            <Route path="/orders/:code" element={<RequireRole><Track /></RequireRole>} />
            <Route path="/profile" element={<RequireRole><Profile /></RequireRole>} />
            <Route path="/payment/mock" element={<RequireRole><PaymentMock /></RequireRole>} />
            <Route path="/payment/result" element={<PaymentResult />} />
            <Route path="*" element={<div className="wrap py-24 text-center"><h1 className="text-3xl font-extrabold">Page not found</h1></div>} />
          </Route>
          <Route path="/admin/*" element={<RequireRole roles={["admin"]}><AdminApp /></RequireRole>} />
          <Route path="/branch/*" element={<RequireRole roles={["branch_manager", "admin"]}><BranchApp /></RequireRole>} />
          <Route path="/rider/*" element={<RequireRole roles={["rider"]}><RiderApp /></RequireRole>} />
        </Routes>
      </Suspense>
    </>
  );
}
