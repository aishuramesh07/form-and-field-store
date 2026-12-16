import { useState } from "react";
import { rateDeliveredOrder } from "../lib/storeApi.js";

function formatRatingDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

export default function OrderRating({ order, onRated }) {
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (rating < 1 || rating > 5) {
      setError("Choose a rating from 1 to 5 stars.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const updatedOrder = await rateDeliveredOrder(order.id, rating, review);
      onRated(updatedOrder);
    } catch (submitError) {
      setError(submitError.message || "Unable to submit your order rating.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="order-rating-section" aria-label="Rate your delivered order">
      {order.order_rating ? (
        <>
          <div className="order-rating-heading">
            <h3>Your order rating</h3>
            <span className="order-rating-stars" aria-label={`${order.order_rating} out of 5 stars`}>
              {"★".repeat(order.order_rating)}{"☆".repeat(5 - order.order_rating)}
            </span>
          </div>
          {order.order_review && <p className="order-rating-review">{order.order_review}</p>}
          {order.rated_at && <small className="order-rating-date">Rated {formatRatingDate(order.rated_at)}</small>}
        </>
      ) : (
        <form className="order-rating-form" onSubmit={handleSubmit}>
          <div className="order-rating-heading">
            <h3>Rate Your Order</h3>
            <span className="order-rating-prompt">How did everything arrive?</span>
          </div>
          <div className="order-rating-picker" role="group" aria-label="Choose an order rating">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                className={value <= rating ? "is-selected" : ""}
                aria-label={`${value} star${value === 1 ? "" : "s"}`}
                aria-pressed={rating === value}
                onClick={() => {
                  setRating(value);
                  setError("");
                }}
              >
                ★
              </button>
            ))}
          </div>
          <label>
            Review note <span>(optional)</span>
            <textarea
              value={review}
              onChange={(event) => setReview(event.target.value)}
              maxLength={1000}
              rows={2}
              placeholder="Share a little about your experience…"
            />
          </label>
          {error && <p className="order-rating-error" role="alert">{error}</p>}
          <button type="submit" className="order-rating-submit" disabled={busy}>
            {busy ? "Submitting…" : "Submit Rating"}
          </button>
        </form>
      )}
    </section>
  );
}
