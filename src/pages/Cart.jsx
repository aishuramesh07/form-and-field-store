import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import EmptyState from "../components/EmptyState.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useShop } from "../context/ShopContext.jsx";
import { createOrder, hasPreviousOrders } from "../lib/storeApi.js";
import { isSupabaseConfigured } from "../lib/supabase.js";
import { paymentMethods } from "../data/paymentMethods.js";
import {
  availableCoupons,
  calculateOrderTotals,
  COUPON_MINIMUM_SUBTOTAL,
  evaluateCoupon,
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_FEE,
} from "../data/promotions.js";
import { citiesByRegion, countryOptions, countryRegions, getDefaultPostalCode, otherCityOption } from "../data/shippingLocations.js";
import SearchableSelect from "../components/SearchableSelect.jsx";
import { formatCurrency } from "../lib/currency.js";
import { getCartItemKey } from "../data/sizing.js";

export default function Cart() {
  const { cart, updateQuantity, removeFromCart, clearCart } = useShop();
  const { user, profile } = useAuth();
  const location = useLocation();
  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [couponFeedback, setCouponFeedback] = useState("");
  const [couponFeedbackIsError, setCouponFeedbackIsError] = useState(false);
  const [firstOrderStatus, setFirstOrderStatus] = useState("checking");
  const [firstOrderCheckError, setFirstOrderCheckError] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [shippingAddress, setShippingAddress] = useState({ line1: "", city: "", region: "", postal_code: "", country: "" });
  const [customCity, setCustomCity] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash_on_delivery");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [orderConfirmation, setOrderConfirmation] = useState(null);
  const promotion = appliedCoupon
    ? evaluateCoupon(appliedCoupon, subtotal, { firstOrderEligible: firstOrderStatus === "eligible" })
    : { valid: true, code: "", discount: 0, freeShipping: false, message: "" };
  const orderTotals = calculateOrderTotals(subtotal, promotion);
  const couponsEligible = subtotal > COUPON_MINIMUM_SUBTOTAL;
  const isFirst25Input = couponInput.trim().toUpperCase() === "FIRST25";
  const canApplyCoupon = couponsEligible || isFirst25Input;
  const couponAmountRemaining = Math.max(1, Math.ceil(COUPON_MINIMUM_SUBTOTAL + 1 - subtotal));
  const shippingAmountRemaining = Math.max(1, Math.ceil(FREE_SHIPPING_THRESHOLD + 1 - subtotal));

  useEffect(() => {
    if (!user?.id) {
      setFirstOrderStatus("signed_out");
      setFirstOrderCheckError("");
      return undefined;
    }

    let active = true;
    setFirstOrderStatus("checking");
    setFirstOrderCheckError("");
    hasPreviousOrders(user.id)
      .then((hasOrders) => {
        if (active) setFirstOrderStatus(hasOrders ? "ineligible" : "eligible");
      })
      .catch((checkError) => {
        if (!active) return;
        setFirstOrderStatus("error");
        setFirstOrderCheckError(checkError.message || "Unable to check first-order eligibility.");
      });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    if (!appliedCoupon) return;
    const currentPromotion = evaluateCoupon(appliedCoupon, subtotal, { firstOrderEligible: firstOrderStatus === "eligible" });
    if (!currentPromotion.valid) {
      setCouponFeedback(currentPromotion.message);
      setCouponFeedbackIsError(true);
    } else if (couponFeedbackIsError) {
      setCouponFeedback("");
      setCouponFeedbackIsError(false);
    }
  }, [appliedCoupon, couponFeedbackIsError, firstOrderStatus, subtotal]);

  useEffect(() => {
    if (profile?.full_name) setCustomerName(profile.full_name);
  }, [profile]);

  function applyCoupon(value = couponInput) {
    if (appliedCoupon) return;
    const code = String(value || "").trim().toUpperCase();
    if (code === "FIRST25") {
      if (!user) {
        setCouponFeedback("Sign in to check FIRST25 eligibility.");
        setCouponFeedbackIsError(true);
        return;
      }
      if (firstOrderStatus === "checking") {
        setCouponFeedback("Checking first-order eligibility. Try again shortly.");
        setCouponFeedbackIsError(true);
        return;
      }
      if (firstOrderStatus === "error") {
        setCouponFeedback("We couldn't verify FIRST25 eligibility. Please try again.");
        setCouponFeedbackIsError(true);
        return;
      }
    }

    const result = evaluateCoupon(value, subtotal, { firstOrderEligible: firstOrderStatus === "eligible" });
    setCouponFeedback(result.message);
    setCouponFeedbackIsError(!result.valid);
    if (!result.valid) return;

    setAppliedCoupon(result.code);
    setCouponInput(result.code);
  }

  function removeCoupon() {
    setAppliedCoupon("");
    setCouponInput("");
    setCouponFeedback("Promo code removed.");
    setCouponFeedbackIsError(false);
  }

  if (orderConfirmation) {
    return (
      <section className="section-wrap content-page order-confirmation-page">
        <div className="order-thank-you-card" role="status">
          <p className="eyebrow">Order confirmed</p>
          <h1>Your order is on its way.</h1>
          <p className="order-thank-you-message">
            Thank you for shopping with Form &amp; Field! Visit us again, keep shopping, let’s meet again.
          </p>
          <div className="order-confirmation-id">
            <span>Order ID</span>
            <code>{orderConfirmation.id}</code>
          </div>
          <div className="order-confirmation-actions">
            <Link
              className="button button-dark"
              to={`/track?order=${encodeURIComponent(orderConfirmation.id)}`}
              state={{ backgroundLocation: location }}
            >
              Track Order
            </Link>
            <Link className="button button-light" to="/">Continue Shopping</Link>
          </div>
        </div>
      </section>
    );
  }

  if (!cart.length) {
    return <EmptyState title="Your bag is taking a breather." message="Find something useful, beautiful, or a little bit of both." />;
  }

  return (
    <section className="section-wrap content-page">
      <p className="eyebrow">Your selection</p>
      <h1>Your bag <span className="heading-count">({cart.reduce((sum, item) => sum + item.quantity, 0)})</span></h1>
      <div className="cart-layout">
        <div className="cart-items">
          {cart.map((item) => {
            const itemKey = getCartItemKey(item);
            const otherVariantQuantity = cart
              .filter((cartItem) => cartItem.id === item.id && getCartItemKey(cartItem) !== itemKey)
              .reduce((total, cartItem) => total + cartItem.quantity, 0);
            const maxQuantity = Math.max(1, item.stock - otherVariantQuantity);
            return (
              <article className="cart-item" key={itemKey}>
                <Link to={`/products/${item.id}`}><img src={item.image} alt={item.name} /></Link>
                <div className="cart-item-info">
                  <p className="eyebrow">{item.category}</p>
                  <Link to={`/products/${item.id}`} className="product-name">{item.name}</Link>
                  <span className="muted">{item.color}</span>
                  {item.size && <span className="cart-item-size">Size: {item.size}</span>}
                  <button className="remove-button" type="button" onClick={() => removeFromCart(itemKey)}>Remove</button>
                </div>
                <label className="cart-quantity">
                  <span className="sr-only">Quantity for {item.name}</span>
                  <input type="number" min="1" max={maxQuantity} value={item.quantity} onChange={(event) => updateQuantity(itemKey, Number(event.target.value) || 1)} />
                </label>
                <strong>{formatCurrency(item.price * item.quantity)}</strong>
              </article>
            );
          })}
        </div>
        <aside className="order-summary">
          <h2>Order summary</h2>
          <section className="checkout-items-summary" aria-label="Items in your order">
            <p>In this order</p>
            {cart.map((item) => (
              <div className="checkout-summary-item" key={getCartItemKey(item)}>
                <span>
                  {item.name} × {item.quantity}
                  {item.size && <small>Size: {item.size}</small>}
                </span>
                <strong>{formatCurrency(item.price * item.quantity)}</strong>
              </div>
            ))}
          </section>
          <section className="shipping-progress" aria-live="polite">
            <strong>
              {orderTotals.freeShipping
                ? "FREESHIP unlocked free delivery."
                : orderTotals.shipping === 0
                  ? "You’ve unlocked free delivery."
                  : `Add ${formatCurrency(shippingAmountRemaining)} more for free delivery.`}
            </strong>
            <div className="shipping-progress-track" role="progressbar" aria-label="Progress toward free delivery" aria-valuemin="0" aria-valuemax={FREE_SHIPPING_THRESHOLD + 1} aria-valuenow={Math.min(subtotal, FREE_SHIPPING_THRESHOLD + 1)}>
              <span style={{ width: `${Math.min((subtotal / (FREE_SHIPPING_THRESHOLD + 1)) * 100, 100)}%` }} />
            </div>
            <p>Free delivery on orders above {formatCurrency(FREE_SHIPPING_THRESHOLD)}; otherwise shipping is {formatCurrency(STANDARD_SHIPPING_FEE)}.</p>
          </section>
          <section className="coupon-panel" aria-label="Promo code">
            <label htmlFor="promo-code">Promo code</label>
            <div className="coupon-entry">
              <input
                id="promo-code"
                value={couponInput}
                disabled={Boolean(appliedCoupon)}
                onChange={(event) => {
                  setCouponInput(event.target.value);
                  setCouponFeedback("");
                  setCouponFeedbackIsError(false);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    applyCoupon();
                  }
                }}
                placeholder="Enter code"
                autoComplete="off"
              />
              <button
                type="button"
                className="button button-dark"
                onClick={() => applyCoupon()}
                disabled={Boolean(appliedCoupon) || !canApplyCoupon}
              >
                {appliedCoupon ? "Applied" : "Apply"}
              </button>
            </div>
            {!couponsEligible && !(isFirst25Input && user && firstOrderStatus === "eligible") && (
              <p className="coupon-eligibility">
                Add items worth {formatCurrency(couponAmountRemaining)} or more to unlock other coupons.
              </p>
            )}
            {appliedCoupon && (
              <div className="applied-coupon">
                <span>{appliedCoupon} applied</span>
                <button type="button" onClick={removeCoupon} aria-label={`Remove ${appliedCoupon} coupon`}>Remove ×</button>
              </div>
            )}
            {couponFeedback && (
              <p className={couponFeedbackIsError ? "form-message" : "coupon-success"} role={couponFeedbackIsError ? "alert" : "status"}>
                {couponFeedback}
              </p>
            )}
            <div className="offer-tags" aria-label="Available offers">
              {availableCoupons.map((offer) => (
                <button type="button" key={offer.code} onClick={() => applyCoupon(offer.code)} disabled={Boolean(appliedCoupon) || !couponsEligible}>
                  <strong>{offer.code}</strong><span>{offer.description}</span>
                </button>
              ))}
            </div>
            {user && firstOrderStatus === "eligible" && (
              <div className="first-order-offer" role="status">
                <strong>First Order Special: 25% OFF (FIRST25)</strong>
                <button type="button" onClick={() => applyCoupon("FIRST25")} disabled={Boolean(appliedCoupon)}>
                  {appliedCoupon ? "Applied" : "Apply offer"}
                </button>
              </div>
            )}
            {user && firstOrderStatus === "error" && (
              <p className="form-message" role="alert">
                First-order eligibility could not be checked: {firstOrderCheckError}
              </p>
            )}
          </section>
          <div><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
          <div><span>Discount{appliedCoupon ? ` (${appliedCoupon})` : ""}</span><span>−{formatCurrency(orderTotals.discount)}</span></div>
          <div><span>Shipping</span><span>{orderTotals.shipping === 0 ? "Free" : formatCurrency(orderTotals.shipping)}</span></div>
          <div className="summary-total"><strong>Final total</strong><strong>{formatCurrency(orderTotals.total)}</strong></div>
          {!isSupabaseConfigured && <p className="form-message" role="alert">Configure Supabase to place an order.</p>}
          {isSupabaseConfigured && !user && (
            <Link className="button button-dark button-full" to="/login?redirect=/cart">Sign in to checkout</Link>
          )}
          {isSupabaseConfigured && user && (
            <button className="button button-dark button-full" type="button" onClick={() => setCheckoutOpen((open) => !open)}>
              {checkoutOpen ? "Close checkout" : "Continue to checkout"}
            </button>
          )}
          <p className="fine-print">Shipping is free on orders above ₹250. Orders are securely priced at checkout.</p>
          {checkoutOpen && user && (
            <form
              className="checkout-form"
              onSubmit={async (event) => {
                event.preventDefault();
                if (appliedCoupon && !promotion.valid) {
                  setError(promotion.message);
                  return;
                }
                const city = shippingAddress.city === otherCityOption.value ? customCity.trim() : shippingAddress.city;
                if (!shippingAddress.country || !shippingAddress.region || !city) {
                  setError("Choose a country and state or region, and enter a city.");
                  return;
                }
                setBusy(true);
                setError("");
                try {
                  const createdOrder = await createOrder({
                    items: cart,
                    shippingAddress: { ...shippingAddress, city },
                    customerName,
                    paymentMethod,
                    couponCode: appliedCoupon,
                  });
                  if (!createdOrder?.id) throw new Error("Order was created, but its ID could not be retrieved.");
                  clearCart();
                  setCheckoutOpen(false);
                  setOrderConfirmation(createdOrder);
                } catch (submitError) {
                  setError(submitError.message || "Unable to place your order.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <h3>Checkout &amp; Payment</h3>
              <label>Full name<input value={customerName} onChange={(event) => setCustomerName(event.target.value)} required /></label>
              <p className="muted">Order confirmation: {user.email}</p>
              <label>Street address<input value={shippingAddress.line1} onChange={(event) => setShippingAddress({ ...shippingAddress, line1: event.target.value })} required autoComplete="street-address" /></label>
              <div className="checkout-fields">
                <SearchableSelect
                  label="Country"
                  value={shippingAddress.country}
                  options={countryOptions}
                  placeholder="Search countries"
                  required
                  onChange={(country) => {
                    setShippingAddress({ ...shippingAddress, country, region: "", city: "", postal_code: "" });
                    setCustomCity("");
                  }}
                />
                <SearchableSelect
                  label="State / region"
                  value={shippingAddress.region}
                  options={(countryRegions[shippingAddress.country] || []).map((region) => ({ value: region, label: region }))}
                  placeholder={shippingAddress.country ? "Search or type a region" : "Choose a country first"}
                  disabled={!shippingAddress.country}
                  allowCustom={shippingAddress.country !== "India"}
                  required
                  onChange={(region) => {
                    setShippingAddress({ ...shippingAddress, region, city: "", postal_code: "" });
                    setCustomCity("");
                  }}
                />
                <SearchableSelect
                  label="City"
                  value={shippingAddress.city}
                  options={[...(citiesByRegion[shippingAddress.region] || []).map((city) => ({ value: city, label: city })), otherCityOption]}
                  placeholder={shippingAddress.region ? "Search cities" : "Choose a state or region first"}
                  disabled={!shippingAddress.region}
                  required
                  onChange={(city) => {
                    setShippingAddress({
                      ...shippingAddress,
                      city,
                      postal_code: city === otherCityOption.value
                        ? ""
                        : getDefaultPostalCode(shippingAddress.country, shippingAddress.region, city),
                    });
                    if (city !== otherCityOption.value) setCustomCity("");
                  }}
                />
                {shippingAddress.city === otherCityOption.value && (
                  <label>
                    Enter city
                    <input
                      value={customCity}
                      onChange={(event) => setCustomCity(event.target.value)}
                      required
                      autoComplete="address-level2"
                    />
                  </label>
                )}
                <label className="postal-code-field">
                  Postal code
                  <span className="postal-code-input-wrap">
                    <input
                      value={shippingAddress.postal_code}
                      onChange={(event) => setShippingAddress({ ...shippingAddress, postal_code: event.target.value })}
                      required
                      autoComplete="postal-code"
                      aria-describedby="postal-code-hint"
                    />
                    {shippingAddress.postal_code && (
                      <button
                        type="button"
                        className="postal-code-clear"
                        aria-label="Clear postal code"
                        onClick={() => setShippingAddress({ ...shippingAddress, postal_code: "" })}
                      >
                        ×
                      </button>
                    )}
                  </span>
                  <small className="field-hint" id="postal-code-hint">Suggested codes are city defaults; check and edit for your exact address.</small>
                </label>
              </div>
              <fieldset className="payment-method-group">
                <legend>Payment method</legend>
                <div className="payment-method-list">
                  {paymentMethods.map((method) => (
                    <label className="payment-option" key={method.value}>
                      <input
                        type="radio"
                        name="payment_method"
                        value={method.value}
                        checked={paymentMethod === method.value}
                        onChange={(event) => setPaymentMethod(event.target.value)}
                        required
                      />
                      <span>{method.label}</span>
                    </label>
                  ))}
                </div>
                <p className="fine-print payment-note">Your selection is saved with the order. Online UPI/card processing is not enabled yet.</p>
              </fieldset>
              {error && <p className="form-message" role="alert">{error}</p>}
              <button className="button button-dark button-full" type="submit" disabled={busy}>
                {busy ? "Placing order…" : `Place order — ${formatCurrency(orderTotals.total)}`}
              </button>
            </form>
          )}
        </aside>
      </div>
    </section>
  );
}
