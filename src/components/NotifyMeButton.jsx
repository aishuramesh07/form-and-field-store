import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useShop } from "../context/ShopContext.jsx";

export default function NotifyMeButton({ product, variant = "card" }) {
  const { user } = useAuth();
  const { stockNotifications, stockNotificationsLoading, subscribeToStockNotification } = useShop();
  const location = useLocation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isActive = stockNotifications.some((notification) => (
    notification.product_id === product.id && !notification.notified
  ));

  async function handleSubscribe() {
    if (!user) {
      navigate("/login", { state: { from: location.pathname } });
      return;
    }
    if (busy || isActive) return;

    setBusy(true);
    setError("");
    try {
      await subscribeToStockNotification(product.id);
    } catch (subscriptionError) {
      setError(subscriptionError.message || "Unable to activate a stock alert. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className={`notify-me-control notify-me-${variant}`}>
      <button
        className={`${variant === "card" ? "product-add-button" : "detail-add-to-bag"} notify-me-button${isActive ? " is-active" : ""}`}
        type="button"
        onClick={handleSubscribe}
        disabled={isActive || busy || stockNotificationsLoading}
        aria-live="polite"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {isActive ? "Notify Active ✓" : stockNotificationsLoading ? "Checking…" : busy ? "Saving…" : "Notify Me"}
      </button>
      {error && <small className="notify-me-error" role="alert">{error}</small>}
    </span>
  );
}
