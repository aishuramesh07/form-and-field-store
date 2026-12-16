import { lazy, Suspense } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import Header from "./components/Header.jsx";
import SiteFooter from "./components/SiteFooter.jsx";
import WelcomeGreetingModal from "./components/WelcomeGreetingModal.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ShopProvider } from "./context/ShopContext.jsx";

const Home = lazy(() => import("./pages/Home.jsx"));
const ProductDetails = lazy(() => import("./pages/ProductDetails.jsx"));
const Cart = lazy(() => import("./pages/Cart.jsx"));
const Wishlist = lazy(() => import("./pages/Wishlist.jsx"));
const Orders = lazy(() => import("./pages/Orders.jsx"));
const TrackOrder = lazy(() => import("./pages/TrackOrder.jsx"));
const Login = lazy(() => import("./pages/Login.jsx"));
const Register = lazy(() => import("./pages/Register.jsx"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard.jsx"));
const Account = lazy(() => import("./pages/Account.jsx"));

export default function App() {
  const location = useLocation();
  const backgroundLocation = location.state?.backgroundLocation;

  return (
    <AuthProvider>
      <ShopProvider>
        <div className="app-shell">
          <Header />
          <main>
            <Suspense fallback={<div className="page-loading" role="status">Loading your shop…</div>}>
              <Routes location={backgroundLocation || location}>
                <Route path="/" element={<Home />} />
                <Route path="/products/:productId" element={<ProductDetails />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/wishlist" element={<Wishlist />} />
                <Route path="/orders" element={<Orders />} />
                <Route path="/track" element={<TrackOrder />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/account" element={<Account />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="*" element={<Home />} />
              </Routes>
              {backgroundLocation && (
                <Routes>
                  <Route path="/track" element={<TrackOrder />} />
                </Routes>
              )}
            </Suspense>
          </main>
          <SiteFooter />
          <WelcomeGreetingModal />
        </div>
      </ShopProvider>
    </AuthProvider>
  );
}
