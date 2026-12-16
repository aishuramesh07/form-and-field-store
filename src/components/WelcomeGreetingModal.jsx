import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { copyTextToClipboard } from "../lib/productSharing.js";

const WELCOME_SESSION_KEY = "form-and-field-welcome-shown";
const FIRST_ORDER_COUPON = "FIRST25";

export default function WelcomeGreetingModal() {
  const { user, profile, loading, profileLoading } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const checkedSession = useRef(false);
  const copiedTimer = useRef(null);
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);

  useEffect(() => {
    if (loading || profileLoading || checkedSession.current) return;
    checkedSession.current = true;

    try {
      if (window.sessionStorage.getItem(WELCOME_SESSION_KEY) === "true") return;
      window.sessionStorage.setItem(WELCOME_SESSION_KEY, "true");
    } catch (error) {
      console.error("Unable to persist the welcome modal session state.", error);
    }

    setIsOpen(true);
  }, [loading, profileLoading]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll("button:not([disabled])")];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;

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
      window.clearTimeout(copiedTimer.current);
      previouslyFocused?.focus?.();
    };
  }, [isOpen]);

  async function handleCopyCode() {
    window.clearTimeout(copiedTimer.current);
    setCopyError("");
    try {
      await copyTextToClipboard(FIRST_ORDER_COUPON);
      setCopied(true);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyError("Unable to copy the code. Please select and copy FIRST25.");
    }
  }

  if (!isOpen) return null;

  const userName = profile?.full_name?.trim() ||
    user?.user_metadata?.full_name?.trim() ||
    user?.email?.split("@")[0];

  return createPortal(
    <div
      className="welcome-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setIsOpen(false);
      }}
    >
      <section
        className="welcome-modal"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-modal-title"
        aria-describedby="welcome-modal-description"
      >
        <button
          className="welcome-modal-close"
          ref={closeButtonRef}
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Close welcome dialog"
        >
          ×
        </button>
        <span className="welcome-modal-eyebrow">A WARM WELCOME</span>
        {user ? (
          <>
            <h2 id="welcome-modal-title">
              {userName ? `Welcome back, ${userName}!` : "Welcome back!"}
            </h2>
            <p className="welcome-modal-description" id="welcome-modal-description">
              We’re glad you’re here. Find something thoughtful for everyday living.
            </p>
          </>
        ) : (
          <>
            <h2 id="welcome-modal-title">Welcome to Form &amp; Field</h2>
            <p className="welcome-modal-description" id="welcome-modal-description">
              — Thoughtful goods for everyday living.
            </p>
          </>
        )}

        <div className="welcome-perks" aria-label="Welcome offers">
          <div className="welcome-perk">
            <span className="welcome-perk-mark" aria-hidden="true">₹</span>
            <span><strong>Free delivery</strong> on orders above ₹250</span>
          </div>
          <div className="welcome-perk">
            <span className="welcome-perk-mark welcome-perk-discount" aria-hidden="true">25%</span>
            <span><strong>25% off your first order</strong> with code <b>FIRST25</b></span>
          </div>
        </div>

        <div className="welcome-modal-actions">
          <button
            className="welcome-explore-button"
            type="button"
            onClick={() => {
              setIsOpen(false);
              navigate("/");
            }}
          >
            Explore Collection
          </button>
          <button className="welcome-copy-button" type="button" onClick={handleCopyCode}>
            {copied ? "Copied! ✓" : "Copy Code FIRST25"}
          </button>
        </div>
        {copied && <p className="welcome-copy-status" role="status">FIRST25 copied to clipboard.</p>}
        {copyError && <p className="welcome-copy-error" role="alert">{copyError}</p>}
      </section>
    </div>,
    document.body,
  );
}
