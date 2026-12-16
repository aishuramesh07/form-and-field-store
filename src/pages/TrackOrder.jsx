import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import OrderTrackingTimeline from "../components/OrderTrackingTimeline.jsx";
import { getOrderTrackingStageIndex, ORDER_TRACKING_STAGES } from "../data/orderTracking.js";
import { getPaymentMethodLabel } from "../data/paymentMethods.js";
import { formatCurrency } from "../lib/currency.js";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchOrderById } from "../lib/storeApi.js";
import { isSupabaseConfigured, supabase } from "../lib/supabase.js";

const DRIVER_PHONE_DIGITS = String(import.meta.env.VITE_DELIVERY_DRIVER_PHONE || "").replace(/\D/g, "");
const HAS_DRIVER_PHONE = /^91\d{10}$/.test(DRIVER_PHONE_DIGITS);
const ACTIVITY_ENTRIES = [
  { title: "Packed with Love", description: "Hand-inspected & eco-wrapped", timestampField: "order_placed_at" },
  { title: "Dispatched", description: "Handed to Green Express Courier", timestampField: "packed_at" },
  { title: "Regional Transit Hub", description: "Arrived at city sorting hub", timestampField: "shipped_at" },
  { title: "Out for Delivery", description: "Your parcel is on its final journey", timestampField: "out_for_delivery_at" },
  { title: "Delivered at Home!", description: "Safely delivered to your doorstep", timestampField: "delivered_at" },
];

function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time not available";
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function estimatedDelivery(order) {
  const orderDate = new Date(order.created_at || order.order_placed_at || "");
  if (Number.isNaN(orderDate.getTime())) return "Not available";
  orderDate.setDate(orderDate.getDate() + 3);
  return formatDateTime(orderDate);
}

function formatPreferredDeliveryDate(value) {
  if (!value) return "Not selected";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

function getHeaderStatus(status, busy) {
  if (busy) return "LOADING";
  if (status === "shipped" || status === "out_for_delivery") return "ON THE ROAD";
  if (status === "packed") return "PACKED";
  if (status === "delivered") return "DELIVERED";
  if (status === "cancelled") return "CANCELLED";
  if (status === "order_placed") return "ORDER PLACED";
  return "TRACK AN ORDER";
}

function getDeliveryStatus(status) {
  if (status === "shipped") return "In Transit";
  if (status === "out_for_delivery") return "Out for Delivery";
  if (status === "delivered") return "Delivered";
  if (status === "cancelled") return "Cancelled";
  if (status === "packed") return "Packed";
  return "Preparing";
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="10" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function DriverAvatar() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#e4ebdf" />
      <circle cx="24" cy="18" r="7" fill="#163a28" />
      <path d="M10 41c1.7-8 6.4-12 14-12s12.3 4 14 12" fill="#163a28" />
      <path d="M17 17c0-5 3-8 7-8s7 3 7 8" fill="none" stroke="#d4af37" strokeWidth="2" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 3h3l2 5-2.2 1.8a15 15 0 0 0 4.4 4.4L16 12l5 2v3c0 1.1-.9 2-2 2C10.7 19 5 13.3 5 6c0-1.7.7-3 2-3Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 11.7a8.1 8.1 0 0 1-12 7.1L4 20l1.2-3.8A8.1 8.1 0 1 1 20 11.7Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9 8.3c.4-.5.8-.4 1.1.1l.8 1.5c.2.4.1.6-.3 1l-.5.5c.5 1 1.3 1.8 2.4 2.3l.5-.6c.3-.4.6-.4 1-.2l1.4.7c.5.2.5.6.2 1-.5.7-1.2 1-2 .8-2.5-.6-4.9-2.8-5.5-5.1-.2-.8.1-1.5.9-2Z" fill="currentColor" />
    </svg>
  );
}

function getActivity(order) {
  const currentIndex = getOrderTrackingStageIndex(order);
  const entries = ACTIVITY_ENTRIES.slice(0, currentIndex + 1).map((entry, index) => ({
    ...entry,
    timestamp: order[entry.timestampField] || (index === 0 ? order.created_at : null),
  }));
  if (order.status === "cancelled") {
    entries.push({
      title: "Cancelled",
      description: order.cancellation_reason || "This order was cancelled",
      timestamp: order.cancelled_at || order.updated_at,
      cancelled: true,
    });
  }
  return entries;
}

function getAddressLines(order) {
  const address = order.shipping_address || {};
  return [
    address.line1,
    [address.city, address.region].filter(Boolean).join(", "),
    [address.postal_code, address.country].filter(Boolean).join(" "),
  ].filter(Boolean);
}

export default function TrackOrder() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedOrderId = searchParams.get("order") || "";
  const backgroundLocation = location.state?.backgroundLocation;
  const [orderId, setOrderId] = useState(requestedOrderId);
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [liveStatus, setLiveStatus] = useState("idle");
  const [liveError, setLiveError] = useState("");
  const lookupSequence = useRef(0);
  const closeButtonRef = useRef(null);

  const closeDrawer = useCallback(() => {
    if (backgroundLocation) {
      navigate(-1);
      return;
    }
    navigate(user ? "/orders" : "/", { replace: true });
  }, [backgroundLocation, navigate, user]);

  const lookupOrder = useCallback(async (value) => {
    const requestSequence = ++lookupSequence.current;
    const normalizedId = String(value || "").trim();
    if (!normalizedId) {
      setOrder(null);
      setBusy(false);
      setError("Enter your order ID.");
      return;
    }

    setBusy(true);
    setOrder(null);
    setError("");
    setLiveError("");
    try {
      const result = await fetchOrderById(normalizedId);
      if (requestSequence !== lookupSequence.current) return;
      if (!result) {
        setError("No matching order was found in your account.");
        return;
      }
      setOrder(result);
    } catch (lookupError) {
      if (requestSequence !== lookupSequence.current) return;
      setError(lookupError.message || "Unable to look up this order.");
    } finally {
      if (requestSequence === lookupSequence.current) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") closeDrawer();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [closeDrawer]);

  useEffect(() => {
    lookupSequence.current += 1;
    setOrder(null);
    setBusy(false);
    setError("");
    setLiveError("");
  }, [user?.id]);

  useEffect(() => {
    if (!requestedOrderId) return;
    setOrderId(requestedOrderId);
    if (!loading && user) void lookupOrder(requestedOrderId);
  }, [requestedOrderId, user?.id, loading, lookupOrder]);

  useEffect(() => {
    if (!user?.id || !order?.id || !supabase) {
      setLiveStatus("idle");
      return undefined;
    }

    let active = true;
    setLiveStatus("connecting");
    const channel = supabase
      .channel(`order-tracking-${order.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${order.id}` },
        ({ new: updatedOrder }) => {
          if (active && updatedOrder.id === order.id) setOrder(updatedOrder);
        },
      )
      .subscribe((status, subscriptionError) => {
        if (!active) return;
        if (status === "SUBSCRIBED") {
          setLiveStatus("live");
          setLiveError("");
          fetchOrderById(order.id)
            .then((latestOrder) => {
              if (active && latestOrder) setOrder(latestOrder);
            })
            .catch((syncError) => {
              if (!active) return;
              setLiveStatus("error");
              setLiveError(syncError.message || "Unable to refresh the live order status.");
            });
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setLiveStatus("error");
          setLiveError(subscriptionError?.message || "Live updates are unavailable.");
        }
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [order?.id, user?.id]);

  const addressLines = order ? getAddressLines(order) : [];
  const headerOrderId = order?.id || requestedOrderId;
  const headerStatus = getHeaderStatus(order?.status, busy);
  const driverMessage = order
    ? `Hi Arjun, I am checking on order ${order.id}. Could you share a delivery update?`
    : "";
  const whatsappUrl = HAS_DRIVER_PHONE && order
    ? `https://wa.me/${DRIVER_PHONE_DIGITS}?text=${encodeURIComponent(driverMessage)}`
    : "";
  const activityEntries = order ? getActivity(order) : [];

  return (
    <div
      className="tracker-drawer-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeDrawer();
      }}
    >
      <section className="tracker-drawer" role="dialog" aria-modal="true" aria-labelledby="tracker-drawer-title">
        <header className="tracker-drawer-header">
          <div className="tracker-drawer-heading">
            <div className="tracker-drawer-title-row">
              <h1 id="tracker-drawer-title">Live Order Tracker</h1>
              <span className={`tracker-header-status${order?.status === "cancelled" ? " is-cancelled" : ""}`}>
                {headerStatus}
              </span>
            </div>
            <p className="tracker-drawer-order-id">
              {headerOrderId ? `ORDER #${headerOrderId.slice(0, 8).toUpperCase()} · ${headerOrderId}` : "Enter an order ID to begin"}
            </p>
          </div>
          <button ref={closeButtonRef} type="button" className="tracker-drawer-close" onClick={closeDrawer} aria-label="Close order tracker">
            ×
          </button>
        </header>

        <div className="tracker-drawer-scroll">
          {loading ? (
            <p className="tracker-drawer-notice" role="status">Loading your account…</p>
          ) : !isSupabaseConfigured ? (
            <p className="notice notice-error" role="alert">Configure Supabase environment variables to track orders.</p>
          ) : !user ? (
            <section className="tracker-drawer-notice">
              <h2>Sign in to track your order.</h2>
              <p>For your privacy, order tracking is available to the account that placed the order.</p>
              <Link className="button button-dark" to="/login?redirect=/track">Sign in to your account</Link>
            </section>
          ) : (
            <>
              <form
                className="tracker-search-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void lookupOrder(orderId);
                }}
              >
                <label htmlFor="tracker-order-id">Track another order</label>
                <div>
                  <input
                    id="tracker-order-id"
                    value={orderId}
                    onChange={(event) => setOrderId(event.target.value)}
                    placeholder="Paste your full order ID"
                    autoComplete="off"
                    required
                  />
                  <button type="submit" className="tracker-search-button" disabled={busy}>
                    {busy ? "Looking…" : "Track"}
                  </button>
                </div>
              </form>

              {error && <p className="notice notice-error tracker-error" role="alert">{error}</p>}
              {liveStatus !== "idle" && (
                <p className={`tracking-connection tracking-connection-${liveStatus}`} aria-live="polite">
                  {liveStatus === "live"
                    ? "Live status updates are connected."
                    : liveStatus === "connecting"
                      ? "Connecting to live status updates…"
                      : `Live updates unavailable: ${liveError}`}
                </p>
              )}

              {order && (
                <>
                  <section className="estimated-delivery-card" aria-label="Estimated delivery and shipping address">
                    <div className="estimated-delivery-main">
                      <p className="tracker-card-eyebrow">Estimated Delivery Date:</p>
                      <strong>{estimatedDelivery(order)}</strong>
                      <div className="tracker-shipping-address">
                        <PinIcon />
                        <address>
                          {addressLines.length
                            ? addressLines.map((line, index) => <span key={`${index}-${line}`}>{line}{index < addressLines.length - 1 ? ", " : ""}</span>)
                            : "Shipping address unavailable"}
                        </address>
                      </div>
                      <small>Payment · {getPaymentMethodLabel(order.payment_method)}</small>
                      <small>Delivery phone · {order.delivery_phone || "Not provided"}</small>
                      <small>
                        Preferred delivery · {formatPreferredDeliveryDate(order.preferred_delivery_date)}
                        {order.delivery_time_slot ? ` · ${order.delivery_time_slot}` : ""}
                      </small>
                    </div>
                    <span className={`tracker-delivery-status tracker-delivery-status-${order.status}`}>
                      {getDeliveryStatus(order.status)}
                    </span>
                  </section>

                  <OrderTrackingTimeline order={order} />

                  <section className="delivery-partner-card" aria-labelledby="delivery-partner-title">
                    <div className="delivery-partner-top">
                      <span className="driver-avatar"><DriverAvatar /></span>
                      <div className="delivery-partner-copy">
                        <div className="delivery-partner-name-row">
                          <h2 id="delivery-partner-title">Arjun Nair</h2>
                          <span className="driver-role-badge">EV Van Driver</span>
                        </div>
                        <p>Form &amp; Field Green Courier <span>•</span> Van: TN 09 EV 4821</p>
                        <strong className="driver-rating">4.9★ rating <span>(850+ safe doorstep deliveries)</span></strong>
                      </div>
                    </div>
                    <div className="driver-contact-actions">
                      {HAS_DRIVER_PHONE ? (
                        <a className="driver-call-button" href={`tel:+${DRIVER_PHONE_DIGITS}`}>
                          <PhoneIcon /> Call Driver
                        </a>
                      ) : (
                        <button className="driver-call-button" type="button" disabled title="Set VITE_DELIVERY_DRIVER_PHONE to enable calls">
                          <PhoneIcon /> Call Driver
                        </button>
                      )}
                      {whatsappUrl ? (
                        <a className="driver-whatsapp-button" href={whatsappUrl} target="_blank" rel="noreferrer">
                          <WhatsAppIcon /> WhatsApp
                        </a>
                      ) : (
                        <button className="driver-whatsapp-button" type="button" disabled title="Set VITE_DELIVERY_DRIVER_PHONE to enable WhatsApp">
                          <WhatsAppIcon /> WhatsApp
                        </button>
                      )}
                    </div>
                    {!HAS_DRIVER_PHONE && <p className="driver-contact-note">Driver contact is unavailable until VITE_DELIVERY_DRIVER_PHONE is configured.</p>}
                  </section>

                  <section className="shipment-activity-card" aria-labelledby="shipment-activity-title">
                    <p className="tracker-card-eyebrow" id="shipment-activity-title">SHIPMENT ACTIVITY LOG:</p>
                    <ol className="shipment-activity-list">
                      {activityEntries.map((entry, index) => (
                        <li className={entry.cancelled ? "is-cancelled" : ""} key={`${entry.title}-${index}`}>
                          <span className="shipment-activity-marker" aria-hidden="true" />
                          <div>
                            <strong>{entry.title}</strong>
                            <p>{entry.description}</p>
                            <time>{formatDateTime(entry.timestamp)}</time>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </section>

                  <section className="package-summary-card" aria-labelledby="package-summary-title">
                    <h2 id="package-summary-title">Items in This Package</h2>
                    <div className="package-items-list">
                      {(order.items || []).map((item, index) => {
                        const quantity = Number(item.quantity || 0);
                        const unitPrice = Number(item.price || 0);
                        const lineTotal = Number(item.line_total ?? unitPrice * quantity);
                        return (
                          <article className="package-item" key={`${item.id}-${index}`}>
                            <div className="package-item-image">
                              {item.image && <img src={item.image} alt={item.name || "Order item"} />}
                            </div>
                            <div className="package-item-copy">
                              <strong>{item.name}</strong>
                              <span>Qty {quantity} × {formatCurrency(unitPrice)}</span>
                            </div>
                            <strong className="package-item-total">{formatCurrency(lineTotal)}</strong>
                          </article>
                        );
                      })}
                    </div>
                    <div className="package-total">
                      <span>Total amount</span>
                      <strong>{formatCurrency(order.total)}</strong>
                    </div>
                  </section>
                </>
              )}
            </>
          )}
        </div>

        {order && (
          <footer className="tracker-drawer-footer">
            <button type="button" className="tracker-close-bottom" onClick={closeDrawer}>Close Tracker</button>
          </footer>
        )}
      </section>
    </div>
  );
}
