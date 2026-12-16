import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { submitStoreFeedback } from "../lib/storeApi.js";

const FEEDBACK_TOPICS = [
  "Product Quality",
  "Delivery Experience",
  "Website & App",
  "Suggestion",
];

export default function FeedbackModal({ onClose }) {
  const [rating, setRating] = useState(0);
  const [topic, setTopic] = useState(FEEDBACK_TOPICS[0]);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape" && !busy) {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusable = [...dialogRef.current.querySelectorAll(
        'button:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      )];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [busy]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (rating < 1 || rating > 5) {
      setError("Please choose a rating from 1 to 5 stars.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await submitStoreFeedback({ rating, topic, feedback: feedback.trim() });
      setSubmitted(true);
    } catch (submitError) {
      setError(submitError.message || "Unable to submit your feedback.");
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div
      className="feedback-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        className="feedback-modal"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-modal-title"
      >
        <div className="feedback-modal-heading">
          <div>
            <p className="feedback-modal-eyebrow">A NOTE TO OUR STUDIO</p>
            <h2 id="feedback-modal-title">{submitted ? "Thank you for sharing." : "We’d love your feedback."}</h2>
          </div>
          <button
            ref={closeRef}
            className="feedback-modal-close"
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close feedback dialog"
          >
            ×
          </button>
        </div>

        {submitted ? (
          <div className="feedback-thank-you" role="status">
            <span aria-hidden="true">✳</span>
            <p>Your note has reached our team. Thank you for helping us make Form &amp; Field better.</p>
            <button type="button" className="feedback-submit-button" onClick={onClose}>Close</button>
          </div>
        ) : (
          <form className="feedback-form" onSubmit={handleSubmit}>
            <fieldset className="feedback-rating-picker">
              <legend>Your rating</legend>
              <div aria-label="Choose a rating from 1 to 5 stars">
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
            </fieldset>
            <label>
              What’s this about?
              <select value={topic} onChange={(event) => setTopic(event.target.value)}>
                {FEEDBACK_TOPICS.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
            <label>
              Your feedback
              <textarea
                value={feedback}
                onChange={(event) => setFeedback(event.target.value)}
                minLength={10}
                maxLength={1000}
                rows={4}
                placeholder="Tell us what went well or how we can do better…"
                required
              />
              <small>{feedback.length}/1000 characters</small>
            </label>
            {error && <p className="feedback-error" role="alert">{error}</p>}
            <button className="feedback-submit-button" type="submit" disabled={busy}>
              {busy ? "Sending your note…" : "Send Feedback"}
            </button>
          </form>
        )}
      </section>
    </div>,
    document.body,
  );
}
