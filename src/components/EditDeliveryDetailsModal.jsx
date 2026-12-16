import { useEffect, useRef, useState } from "react";
import {
  citiesByRegion,
  countryOptions,
  countryRegions,
  getDefaultPostalCode,
  otherCityOption,
} from "../data/shippingLocations.js";
import { DELIVERY_TIME_SLOTS } from "../data/orderTracking.js";
import { updateOrderDeliveryDetails } from "../lib/storeApi.js";
import SearchableSelect from "./SearchableSelect.jsx";

function toLocalDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDeliveryDateBounds() {
  const today = new Date();
  const earliest = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const latest = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7);
  return { min: toLocalDateInputValue(earliest), max: toLocalDateInputValue(latest) };
}

function getInitialDeliveryAddress(order) {
  const address = order.shipping_address || {};
  return {
    line1: address.line1 || "",
    country: address.country || "",
    region: address.region || "",
    city: address.city || "",
    postal_code: address.postal_code || "",
  };
}

export default function EditDeliveryDetailsModal({ order, onClose, onUpdated }) {
  const dateBounds = getDeliveryDateBounds();
  const initialDate = order.preferred_delivery_date
    && order.preferred_delivery_date >= dateBounds.min
    && order.preferred_delivery_date <= dateBounds.max
    ? order.preferred_delivery_date
    : dateBounds.min;
  const [deliveryPhone, setDeliveryPhone] = useState(order.delivery_phone || "");
  const [shippingAddress, setShippingAddress] = useState(getInitialDeliveryAddress(order));
  const [customCity, setCustomCity] = useState("");
  const [preferredDeliveryDate, setPreferredDeliveryDate] = useState(initialDate);
  const [deliveryTimeSlot, setDeliveryTimeSlot] = useState(order.delivery_time_slot || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const closeButtonRef = useRef(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape" && !busy) onClose();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [busy, onClose]);

  async function submitChanges(event) {
    event.preventDefault();
    setError("");

    const phone = deliveryPhone.trim();
    const city = shippingAddress.city === otherCityOption.value ? customCity.trim() : shippingAddress.city.trim();
    if (!/^\d{10}$/.test(phone)) {
      setError("Enter a valid 10-digit phone number.");
      return;
    }
    if (!shippingAddress.line1.trim() || !shippingAddress.country || !shippingAddress.region || !city || !shippingAddress.postal_code.trim()) {
      setError("Complete the street, country, state, city, and postal code fields.");
      return;
    }
    if (preferredDeliveryDate < dateBounds.min || preferredDeliveryDate > dateBounds.max) {
      setError("Choose a delivery date from tomorrow through the next seven days.");
      return;
    }
    if (!DELIVERY_TIME_SLOTS.includes(deliveryTimeSlot)) {
      setError("Choose a preferred delivery time slot.");
      return;
    }

    setBusy(true);
    try {
      const updatedOrder = await updateOrderDeliveryDetails({
        orderId: order.id,
        deliveryPhone: phone,
        shippingAddress: {
          line1: shippingAddress.line1.trim(),
          country: shippingAddress.country,
          region: shippingAddress.region,
          city,
          postal_code: shippingAddress.postal_code.trim(),
        },
        preferredDeliveryDate,
        deliveryTimeSlot,
      });
      onUpdated(updatedOrder);
      onClose();
    } catch (saveError) {
      setError(saveError.message || "Unable to update delivery details.");
    } finally {
      setBusy(false);
    }
  }

  const stateOptions = (countryRegions[shippingAddress.country] || []).map((region) => ({ value: region, label: region }));
  const cityOptions = [
    ...(citiesByRegion[shippingAddress.region] || []).map((city) => ({ value: city, label: city })),
    otherCityOption,
  ];

  return (
    <div
      className="delivery-edit-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section className="delivery-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="delivery-edit-title">
        <header className="delivery-edit-header">
          <div>
            <p className="eyebrow">Order #{order.id.slice(0, 8).toUpperCase()}</p>
            <h2 id="delivery-edit-title">Edit Delivery Details</h2>
          </div>
          <button ref={closeButtonRef} className="delivery-edit-close" type="button" onClick={onClose} disabled={busy} aria-label="Close delivery details">
            ×
          </button>
        </header>

        <form className="delivery-edit-form" onSubmit={submitChanges}>
          <label>
            Phone number
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={deliveryPhone}
              onChange={(event) => setDeliveryPhone(event.target.value.replace(/\D/g, "").slice(0, 10))}
              pattern="\d{10}"
              maxLength={10}
              placeholder="10-digit mobile number"
              required
            />
          </label>

          <label>
            Street address
            <input
              value={shippingAddress.line1}
              onChange={(event) => setShippingAddress((current) => ({ ...current, line1: event.target.value }))}
              autoComplete="street-address"
              required
            />
          </label>

          <div className="delivery-edit-fields">
            <SearchableSelect
              label="Country"
              value={shippingAddress.country}
              options={countryOptions}
              placeholder="Search countries"
              required
              onChange={(country) => setShippingAddress((current) => ({
                ...current,
                country,
                region: "",
                city: "",
                postal_code: "",
              }))}
            />
            <SearchableSelect
              label="State / region"
              value={shippingAddress.region}
              options={stateOptions}
              placeholder={shippingAddress.country ? "Search or type a region" : "Choose a country first"}
              disabled={!shippingAddress.country}
              allowCustom={shippingAddress.country !== "India"}
              required
              onChange={(region) => setShippingAddress((current) => ({
                ...current,
                region,
                city: "",
                postal_code: "",
              }))}
            />
            <SearchableSelect
              label="City"
              value={shippingAddress.city}
              options={cityOptions}
              placeholder={shippingAddress.region ? "Search cities" : "Choose a state or region first"}
              disabled={!shippingAddress.region}
              allowCustom
              required
              onChange={(city) => {
                setShippingAddress((current) => ({
                  ...current,
                  city,
                  postal_code: city === otherCityOption.value
                    ? ""
                    : getDefaultPostalCode(current.country, current.region, city),
                }));
                if (city === otherCityOption.value) setCustomCity("");
              }}
            />
            {shippingAddress.city === otherCityOption.value && (
              <label>
                Enter city
                <input
                  value={customCity}
                  onChange={(event) => setCustomCity(event.target.value)}
                  autoComplete="address-level2"
                  required
                />
              </label>
            )}
            <label className="delivery-postal-field">
              Postal code
              <span className="postal-code-input-wrap">
                <input
                  value={shippingAddress.postal_code}
                  onChange={(event) => setShippingAddress((current) => ({ ...current, postal_code: event.target.value }))}
                  autoComplete="postal-code"
                  required
                />
                {shippingAddress.postal_code && (
                  <button
                    type="button"
                    className="postal-code-clear"
                    aria-label="Clear postal code"
                    onClick={() => setShippingAddress((current) => ({ ...current, postal_code: "" }))}
                  >
                    ×
                  </button>
                )}
              </span>
            </label>
          </div>

          <div className="delivery-edit-fields">
            <label>
              Preferred delivery date
              <input
                type="date"
                value={preferredDeliveryDate}
                min={dateBounds.min}
                max={dateBounds.max}
                onChange={(event) => setPreferredDeliveryDate(event.target.value)}
                required
              />
            </label>
            <label>
              Preferred time slot
              <select value={deliveryTimeSlot} onChange={(event) => setDeliveryTimeSlot(event.target.value)} required>
                <option value="">Choose a time slot</option>
                {DELIVERY_TIME_SLOTS.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
              </select>
            </label>
          </div>

          {error && <p className="notice notice-error delivery-edit-error" role="alert">{error}</p>}
          <div className="delivery-edit-actions">
            <button type="button" className="button button-outline" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" className="button button-dark" disabled={busy}>{busy ? "Saving…" : "Save Delivery Details"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
