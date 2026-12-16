import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatCurrency } from "../lib/currency.js";
import { copyTextToClipboard, getProductShareData } from "../lib/productSharing.js";

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7h14v-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function ShareProductModal({ product, onClose }) {
  const shareData = getProductShareData(product);
  const [copied, setCopied] = useState(false);
  const [shareStatus, setShareStatus] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [sharing, setSharing] = useState(false);
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const copiedTimer = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled])',
      )];
      if (!focusable.length) {
        event.preventDefault();
        return;
      }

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
      window.clearTimeout(copiedTimer.current);
      previouslyFocused?.focus?.();
    };
  }, []);

  function showCopied(message = "Product link copied to clipboard.") {
    window.clearTimeout(copiedTimer.current);
    setCopied(true);
    setShareStatus(message);
    copiedTimer.current = window.setTimeout(() => {
      setCopied(false);
      setShareStatus("");
    }, 2000);
  }

  async function handleCopy() {
    setErrorMessage("");
    try {
      await copyTextToClipboard(shareData.url);
      showCopied();
    } catch {
      setErrorMessage("Unable to copy the link. You can select and copy the URL above.");
    }
  }

  async function handleMoreSharingOptions() {
    const nativeShareData = {
      title: product.name,
      text: shareData.message,
      url: shareData.url,
    };
    setErrorMessage("");
    setShareStatus("");
    setCopied(false);
    window.clearTimeout(copiedTimer.current);
    setSharing(true);
    try {
      if (typeof navigator.share === "function" &&
        (typeof navigator.canShare !== "function" || navigator.canShare(nativeShareData))) {
        await navigator.share(nativeShareData);
        setShareStatus("Share sheet opened.");
      } else {
        await copyTextToClipboard(shareData.url);
        showCopied("Sharing isn't supported here, so the product link was copied.");
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        setErrorMessage("Unable to open sharing options. Please copy the product link instead.");
      }
    } finally {
      setSharing(false);
    }
  }

  return createPortal(
    <div
      className="share-product-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="share-product-dialog"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-product-title"
        aria-describedby="share-product-description"
      >
        <div className="share-product-topline">
          <span className="share-product-badge"><ShareIcon /> Social Sharing</span>
          <button
            ref={closeButtonRef}
            className="share-product-close"
            type="button"
            onClick={onClose}
            aria-label="Close share product dialog"
          >
            ×
          </button>
        </div>
        <h2 id="share-product-title">Share This Product</h2>
        <p className="share-product-description" id="share-product-description">
          Share this handcrafted piece with friends on WhatsApp or social media.
        </p>

        <article className="share-product-preview">
          <img src={product.image} alt={product.name} />
          <div className="share-product-preview-copy">
            <p className="share-product-brand">FORM &amp; FIELD</p>
            <h3>{product.name}</h3>
            <div className="share-product-prices">
              <strong>{formatCurrency(product.price)}</strong>
              <del>{formatCurrency(shareData.mrp)}</del>
              <span className="share-product-savings">Save {shareData.savingsPercent}%</span>
            </div>
          </div>
        </article>

        <div className="share-product-app-actions">
          <a
            className="share-product-app-button share-product-whatsapp"
            href={shareData.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Share on WhatsApp
          </a>
          <a
            className="share-product-app-button share-product-twitter"
            href={shareData.twitterUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            X (Twitter)
          </a>
        </div>

        <div className="share-product-link-row">
          <input
            type="url"
            value={shareData.url}
            readOnly
            aria-label="Direct product URL"
            onFocus={(event) => event.currentTarget.select()}
          />
          <button type="button" onClick={handleCopy}>
            {copied ? "Copied! ✓" : "Copy Link"}
          </button>
        </div>

        <button
          className="share-product-more-button"
          type="button"
          onClick={handleMoreSharingOptions}
          disabled={sharing}
        >
          {sharing ? "Opening sharing options…" : "More Sharing Options (Instagram, Telegram, SMS)"}
        </button>
        {shareStatus && <p className="share-product-status" role="status">{shareStatus}</p>}
        {errorMessage && <p className="share-product-error" role="alert">{errorMessage}</p>}
      </section>
    </div>,
    document.body,
  );
}
