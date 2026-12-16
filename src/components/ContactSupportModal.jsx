import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { submitSupportInquiry } from "../lib/storeApi.js";

const SUPPORT_EMAIL = "support@formandfield.in";
const SUPPORT_PHONE = "+91 98765 43210";

export default function ContactSupportModal({ onClose }) {
  const { user } = useAuth();
  const [email, setEmail] = useState(user?.email || "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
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
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled])',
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

  async function handleCopyEmail() {
    setCopyStatus("");
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopyStatus("Email copied.");
    } catch {
      setCopyStatus("Copy isn’t available here. Please select the email address to copy it.");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await submitSupportInquiry({ email: email.trim(), message: message.trim() });
      setSubmitted(true);
    } catch (submitError) {
      setError(submitError.message || "Unable to send your inquiry. Please try again.");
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
        className="feedback-modal contact-support-modal"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-support-title"
      >
        <div className="feedback-modal-heading">
          <div>
            <p className="feedback-modal-eyebrow">CUSTOMER CARE · CHENNAI</p>
            <h2 id="contact-support-title">{submitted ? "We’ll be in touch." : "How can we help?"}</h2>
          </div>
          <button
            ref={closeRef}
            className="feedback-modal-close"
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close contact support dialog"
          >
            ×
          </button>
        </div>

        {submitted ? (
          <div className="feedback-thank-you" role="status">
            <span aria-hidden="true">✳</span>
            <p>Your inquiry has reached our customer care team. We’ll reply to the email address you provided.</p>
            <button type="button" className="feedback-submit-button" onClick={onClose}>Close</button>
          </div>
        ) : (
          <>
            <div className="support-contact-details">
              <div className="support-contact-row">
                <div>
                  <span>Email</span>
                  <strong>{SUPPORT_EMAIL}</strong>
                </div>
                <button className="support-copy-email" type="button" onClick={handleCopyEmail}>Copy Email</button>
              </div>
              <a className="support-contact-row support-contact-link" href={`mailto:${SUPPORT_EMAIL}?subject=Form%20%26%20Field%20Support`}>
                <span>Send Email</span><span aria-hidden="true">↗</span>
              </a>
              <div className="support-contact-row">
                <div>
                  <span>Customer care</span>
                  <strong>{SUPPORT_PHONE}</strong>
                </div>
                <a className="support-inline-link" href="tel:+919876543210">Call Now</a>
              </div>
              <div className="support-hours">
                <span>Support hours</span>
                <strong>Chennai · Mon–Sat, 9 AM – 7 PM IST</strong>
              </div>
              {copyStatus && <p className="support-copy-status" role="status">{copyStatus}</p>}
            </div>

            <form className="feedback-form support-inquiry-form" onSubmit={handleSubmit}>
              <h3>Send Support Inquiry</h3>
              <label>
                Your email
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={254}
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                />
              </label>
              <label>
                How can we help?
                <textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  minLength={10}
                  maxLength={700}
                  rows={3}
                  placeholder="Tell us a little about your question…"
                  required
                />
                <small>{message.length}/700 characters</small>
              </label>
              {error && <p className="feedback-error" role="alert">{error}</p>}
              <button className="feedback-submit-button" type="submit" disabled={busy}>
                {busy ? "Sending inquiry…" : "Send Support Inquiry"}
              </button>
            </form>
          </>
        )}
      </section>
    </div>,
    document.body,
  );
}
