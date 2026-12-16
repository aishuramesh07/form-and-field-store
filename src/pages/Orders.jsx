import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { cancelCustomerOrder, deleteCancelledOrder, fetchOrders, undoCancelOrder } from "../lib/storeApi.js";
import { isSupabaseConfigured } from "../lib/supabase.js";
import { getPaymentMethodLabel } from "../data/paymentMethods.js";
import {
  canCustomerCancelOrder,
  canModifyDeliveryDetails,
  CANCELLATION_REASONS,
  getCancelledOrderRemovalTimeLeft,
  getOrderStatusLabel,
} from "../data/orderTracking.js";
import { formatCurrency } from "../lib/currency.js";
import EditDeliveryDetailsModal from "../components/EditDeliveryDetailsModal.jsx";
import OrderRating from "../components/OrderRating.jsx";
import OrderTrackingTimeline from "../components/OrderTrackingTimeline.jsx";

function formatDeliveryDate(value) {
  if (!value) return "Not selected";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

function formatShippingAddress(address = {}) {
  return [address.line1, address.city, address.region, address.postal_code, address.country]
    .filter(Boolean)
    .join(", ");
}

function formatRemovalCountdown(milliseconds) {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function Orders() {
  const location = useLocation();
  const { user, loading } = useAuth();
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [cancellingOrderId, setCancellingOrderId] = useState("");
  const [cancellationReason, setCancellationReason] = useState("");
  const [cancellationError, setCancellationError] = useState("");
  const [cancellationBusy, setCancellationBusy] = useState(false);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [deletionPromptOrderId, setDeletionPromptOrderId] = useState("");
  const [deletingOrderId, setDeletingOrderId] = useState("");
  const [deletionError, setDeletionError] = useState("");
  const [undoingOrderId, setUndoingOrderId] = useState("");
  const [undoErrorOrderId, setUndoErrorOrderId] = useState("");
  const [undoError, setUndoError] = useState("");
  const [editingOrderId, setEditingOrderId] = useState("");
  const autoPromptShown = useRef(false);
  const keepHistoryButtonRef = useRef(null);

  async function confirmCancellation(orderId) {
    setCancellationBusy(true);
    setCancellationError("");
    try {
      const updatedOrder = await cancelCustomerOrder(orderId, cancellationReason);
      setOrders((current) => current.map((order) => order.id === orderId ? { ...order, ...updatedOrder } : order));
      setCancellingOrderId("");
      setCancellationReason("");
    } catch (cancelError) {
      setCancellationError(cancelError.message || "Unable to cancel this order.");
    } finally {
      setCancellationBusy(false);
    }
  }

  async function confirmDeletion(orderId) {
    setDeletingOrderId(orderId);
    setDeletionError("");
    try {
      await deleteCancelledOrder(orderId);
      setOrders((current) => current.filter((order) => order.id !== orderId));
      setDeletionPromptOrderId("");
    } catch (deleteError) {
      setDeletionError(deleteError.message || "Unable to remove this cancelled order.");
    } finally {
      setDeletingOrderId("");
    }
  }

  async function regainOrder(orderId) {
    setUndoingOrderId(orderId);
    setUndoErrorOrderId("");
    setUndoError("");
    try {
      const restoredOrder = await undoCancelOrder(orderId);
      setOrders((current) => current.map((order) => order.id === orderId ? { ...order, ...restoredOrder } : order));
    } catch (restoreError) {
      setUndoErrorOrderId(orderId);
      setUndoError(restoreError.message || "Unable to restore this cancelled order.");
    } finally {
      setUndoingOrderId("");
    }
  }

  function keepOrderInHistory() {
    autoPromptShown.current = true;
    setDeletionPromptOrderId("");
    setDeletionError("");
  }

  useEffect(() => {
    if (loading) return;
    if (!isSupabaseConfigured) {
      setError("Configure Supabase environment variables to view orders.");
      setBusy(false);
      return;
    }
    if (!user) {
      setBusy(false);
      return;
    }

    let active = true;
    fetchOrders()
      .then((result) => { if (active) setOrders(result); })
      .catch((fetchError) => { if (active) setError(fetchError.message || "Unable to load your orders."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [user, loading]);

  useEffect(() => {
    autoPromptShown.current = false;
    setDeletionPromptOrderId("");
  }, [user?.id]);

  useEffect(() => {
    if (!orders.some((order) => order.status === "cancelled")) return undefined;
    const intervalId = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, [orders]);

  useEffect(() => {
    if (autoPromptShown.current || deletionPromptOrderId || deletingOrderId || undoingOrderId) return;
    const expiredOrder = orders.find((order) => (
      order.status === "cancelled"
      && getCancelledOrderRemovalTimeLeft(order.cancelled_at, clockNow) === 0
    ));
    if (!expiredOrder) return;
    autoPromptShown.current = true;
    setDeletionError("");
    setDeletionPromptOrderId(expiredOrder.id);
  }, [orders, clockNow, deletionPromptOrderId, deletingOrderId, undoingOrderId]);

  useEffect(() => {
    if (!deletionPromptOrderId) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [deletionPromptOrderId]);

  useEffect(() => {
    if (!deletionPromptOrderId) return undefined;
    keepHistoryButtonRef.current?.focus();
    function handleEscape(event) {
      if (event.key === "Escape" && !deletingOrderId) keepOrderInHistory();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [deletionPromptOrderId, deletingOrderId]);

  if (loading || busy) return <div className="page-loading" role="status">Loading your orders…</div>;
  if (error) return <section className="section-wrap content-page"><p className="notice notice-error" role="alert">{error}</p></section>;
  if (!user) {
    return (
      <section className="empty-state">
        <span className="empty-icon" aria-hidden="true">✳</span>
        <h2>Your orders, all in one place.</h2>
        <p>Sign in to see order updates and everything you've brought home.</p>
        <Link className="button button-dark" to="/login">Sign in to your account</Link>
      </section>
    );
  }

  if (orders.length === 0) {
    return (
      <section className="empty-state">
        <span className="empty-icon" aria-hidden="true">✳</span>
        <h2>Your next good thing starts here.</h2>
        <p>Your orders will appear here after checkout.</p>
        <Link className="button button-dark" to="/">Explore the collection</Link>
      </section>
    );
  }

  const orderForDeletion = orders.find((order) => order.id === deletionPromptOrderId);
  const orderForEditing = orders.find((order) => order.id === editingOrderId);

  return (
    <section className="section-wrap content-page">
      <p className="eyebrow">The details</p>
      <h1>Your orders</h1>
      <div className="orders-list">
        {orders.map((order) => (
          <article className="order-card" key={order.id}>
            <div className={`order-card-heading${order.status === "cancelled" && getCancelledOrderRemovalTimeLeft(order.cancelled_at, clockNow) > 0 ? " has-active-cancellation" : ""}`}>
              <div>
                <p className="eyebrow">Placed {new Date(order.created_at).toLocaleDateString()}</p>
                <h2>Order #{order.id.slice(0, 8).toUpperCase()}</h2>
                <small className="order-id-full">Order ID: {order.id}</small>
              </div>
              <div className="order-status-group">
                <span className={`status-pill status-${order.status}`}>{getOrderStatusLabel(order.status)}</span>
                {order.status === "cancelled" && (() => {
                  const remaining = getCancelledOrderRemovalTimeLeft(order.cancelled_at, clockNow);
                  return (
                    <>
                      <div className={`cancelled-removal-row${remaining > 0 ? " has-undo-action" : ""}`}>
                        <span className={`cancelled-removal-badge${remaining === 0 ? " is-ready" : ""}`}>
                          {remaining === null
                            ? "Cancelled — removal timer unavailable"
                            : remaining > 0
                              ? `Cancelled — removal prompt in ${formatRemovalCountdown(remaining)}`
                              : "Cancelled — ready to remove"}
                        </span>
                        {remaining > 0 && (
                          <button
                            type="button"
                            className="undo-cancel-order"
                            disabled={undoingOrderId === order.id}
                            onClick={() => regainOrder(order.id)}
                          >
                            {undoingOrderId === order.id ? "Restoring…" : "Undo Cancel / Regain Order"}
                          </button>
                        )}
                        {remaining === 0 && (
                          <button
                            type="button"
                            className="remove-cancelled-order"
                            onClick={() => {
                              autoPromptShown.current = true;
                              setDeletionError("");
                              setDeletionPromptOrderId(order.id);
                            }}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      {undoErrorOrderId === order.id && <p className="undo-cancel-error" role="alert">{undoError}</p>}
                    </>
                  );
                })()}
              </div>
            </div>
            <OrderTrackingTimeline order={order} />
            <Link
              className="text-link track-order-link"
              to={`/track?order=${encodeURIComponent(order.id)}`}
              state={{ backgroundLocation: location }}
            >
              Track this order →
            </Link>
            <section className="order-delivery-details" aria-label="Delivery details">
              <div>
                <span>Delivery address</span>
                <strong>{formatShippingAddress(order.shipping_address) || "Address unavailable"}</strong>
              </div>
              <div><span>Phone</span><strong>{order.delivery_phone || "Not provided"}</strong></div>
              <div>
                <span>Preferred delivery</span>
                <strong>
                  {formatDeliveryDate(order.preferred_delivery_date)}
                  {order.delivery_time_slot ? ` · ${order.delivery_time_slot}` : ""}
                </strong>
              </div>
              {order.delivery_updated_at && <span className="delivery-updated-note">Delivery details updated</span>}
              {canModifyDeliveryDetails(order.status) && (
                <button
                  type="button"
                  className="edit-delivery-details-button"
                  onClick={() => setEditingOrderId(order.id)}
                >
                  Edit Delivery Details
                </button>
              )}
            </section>
            <div className="order-card-items">
              {(order.items || []).map((item, index) => (
                <div className="order-card-item" key={`${item.id}-${index}`}>
                  <img src={item.image} alt="" />
                  <span className="order-item-description">
                    {item.name} <span className="muted">× {item.quantity}</span>
                    {item.size && <small className="order-item-size">Size: {item.size}</small>}
                  </span>
                  <strong>{formatCurrency(Number(item.line_total ?? item.price * item.quantity))}</strong>
                </div>
              ))}
            </div>
            <div className="order-card-payment">
              <span>Payment method</span>
              <strong>{getPaymentMethodLabel(order.payment_method)}</strong>
            </div>
            <div className="order-card-charges">
              <div><span>Subtotal</span><strong>{formatCurrency(order.subtotal)}</strong></div>
              {order.coupon_code && <div><span>Coupon · {order.coupon_code}</span><strong>−{formatCurrency(order.discount)}</strong></div>}
              <div><span>Shipping</span><strong>{Number(order.shipping) === 0 ? "Free" : formatCurrency(order.shipping)}</strong></div>
            </div>
            <div className="order-card-total"><span>Total</span><strong>{formatCurrency(order.total)}</strong></div>
            {order.status === "delivered" && (
              <OrderRating
                order={order}
                onRated={(updatedOrder) => {
                  setOrders((current) => current.map((item) => (
                    item.id === updatedOrder.id ? { ...item, ...updatedOrder } : item
                  )));
                }}
              />
            )}
            {canCustomerCancelOrder(order.status) && (
              <section className="order-cancel-control" aria-label={`Cancellation options for order ${order.id}`}>
                {cancellingOrderId === order.id ? (
                  <div className="cancel-order-confirmation" aria-labelledby={`cancel-prompt-${order.id}`}>
                    <p id={`cancel-prompt-${order.id}`}>Are you sure you want to cancel this order?</p>
                    <label htmlFor={`cancel-reason-${order.id}`}>Reason (optional)</label>
                    <select
                      id={`cancel-reason-${order.id}`}
                      value={cancellationReason}
                      onChange={(event) => setCancellationReason(event.target.value)}
                    >
                      <option value="">No reason</option>
                      {CANCELLATION_REASONS.map((reason) => <option key={reason} value={reason}>{reason}</option>)}
                    </select>
                    {cancellationError && <p className="form-message" role="alert">{cancellationError}</p>}
                    <div className="cancel-order-actions">
                      <button
                        type="button"
                        className="button button-dark cancel-order-confirm"
                        disabled={cancellationBusy}
                        onClick={() => confirmCancellation(order.id)}
                      >
                        {cancellationBusy ? "Cancelling…" : "Confirm cancellation"}
                      </button>
                      <button
                        type="button"
                        className="button button-outline"
                        disabled={cancellationBusy}
                        onClick={() => {
                          setCancellingOrderId("");
                          setCancellationError("");
                          setCancellationReason("");
                        }}
                      >
                        Keep order
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="text-button danger-link cancel-order-button"
                    onClick={() => {
                      setCancellingOrderId(order.id);
                      setCancellationReason("");
                      setCancellationError("");
                    }}
                  >
                    Cancel Order
                  </button>
                )}
              </section>
            )}
          </article>
        ))}
      </div>
      {orderForDeletion && (
        <div className="delete-order-backdrop">
          <section className="delete-order-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-order-title">
            <p className="eyebrow">Order history</p>
            <h2 id="delete-order-title">Are you sure you want to permanently remove this cancelled order from your order history?</h2>
            <p className="delete-order-id">Order #{orderForDeletion.id.slice(0, 8).toUpperCase()}</p>
            {deletionError && <p className="notice notice-error" role="alert">{deletionError}</p>}
            <div className="delete-order-actions">
              <button
                ref={keepHistoryButtonRef}
                type="button"
                className="keep-order-button"
                disabled={Boolean(deletingOrderId)}
                onClick={keepOrderInHistory}
              >
                Keep in History
              </button>
              <button
                type="button"
                className="confirm-delete-order-button"
                disabled={Boolean(deletingOrderId)}
                onClick={() => confirmDeletion(orderForDeletion.id)}
              >
                {deletingOrderId === orderForDeletion.id ? "Deleting…" : "Confirm Delete"}
              </button>
            </div>
          </section>
        </div>
      )}
      {orderForEditing && (
        <EditDeliveryDetailsModal
          order={orderForEditing}
          onClose={() => setEditingOrderId("")}
          onUpdated={(updatedOrder) => {
            setOrders((current) => current.map((order) => (
              order.id === updatedOrder.id ? { ...order, ...updatedOrder } : order
            )));
          }}
        />
      )}
    </section>
  );
}
