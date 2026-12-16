import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useShop } from "../context/ShopContext.jsx";
import { copyTextToClipboard } from "../lib/productSharing.js";

const FIRST_ORDER_COUPON = "FIRST25";

function TruckIcon() {
  return (
    <svg viewBox="0 0 64 40" aria-hidden="true">
      <path d="M4 8h34v22H4z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M38 16h12l9 9v5H38z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M43 18v7h11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="17" cy="31" r="5" fill="currentColor" />
      <circle cx="48" cy="31" r="5" fill="currentColor" />
      <circle cx="17" cy="31" r="2" fill="var(--warm-cream)" />
      <circle cx="48" cy="31" r="2" fill="var(--warm-cream)" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20.8 8.7c0 5-8.8 10.1-8.8 10.1S3.2 13.7 3.2 8.7A4.6 4.6 0 0 1 12 6.4a4.6 4.6 0 0 1 8.8 2.3Z" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 8h14l1 13H4L5 8Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9 9V6a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export default function Header() {
  const location = useLocation();
  const { cart, wishlist } = useShop();
  const { user, profile } = useAuth();
  const [announcementFeedback, setAnnouncementFeedback] = useState("");
  const announcementTimer = useRef(null);
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const profileName = profile?.full_name || user?.email?.split("@")[0] || "Account";
  const initials = profileName
    .split(/[ ._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "A";

  useEffect(() => () => window.clearTimeout(announcementTimer.current), []);

  function closeProfileMenu(event) {
    const menu = event.currentTarget.closest("details");
    if (menu) menu.open = false;
  }

  async function handleAnnouncementClick() {
    window.clearTimeout(announcementTimer.current);
    try {
      await copyTextToClipboard(FIRST_ORDER_COUPON);
      setAnnouncementFeedback("Code FIRST25 copied!");
    } catch {
      setAnnouncementFeedback("Couldn't copy FIRST25. Please copy the code manually.");
    }
    announcementTimer.current = window.setTimeout(() => setAnnouncementFeedback(""), 2200);
  }

  return (
    <header className="site-header">
      <button
        className="announcement"
        type="button"
        onClick={handleAnnouncementClick}
        aria-label="Copy FIRST25 first-order discount code"
        aria-live="polite"
      >
        {announcementFeedback ? (
          <span className="announcement-copy">{announcementFeedback}</span>
        ) : (
          <span className="announcement-copy">
            Free shipping on orders above ₹250&nbsp; • &nbsp;Get 25% OFF your first order with code{" "}
            <span className="announcement-code">{FIRST_ORDER_COUPON}</span>
          </span>
        )}
      </button>
      <div className="header-inner">
        <Link className="brand-mark" to="/" aria-label="Form and Field home">FORM <span>&</span> FIELD</Link>
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/">Shop</NavLink>
          <NavLink to="/orders">Orders</NavLink>
          <NavLink to="/admin">Studio</NavLink>
        </nav>
        <div className="header-actions" aria-label="Your account and shopping actions">
          <NavLink
            to="/track"
            state={location.pathname === "/track" ? undefined : { backgroundLocation: location }}
            className="header-action-button track-action"
            aria-label="Track your order"
            title="Track your order"
          >
            <TruckIcon />
          </NavLink>
          <NavLink to="/wishlist" aria-label={`Wishlist, ${wishlist.length} items`} className="header-action-button wishlist-action" title="Wishlist">
            <HeartIcon />
            <span className="action-count wishlist-count">{wishlist.length > 99 ? "99+" : wishlist.length}</span>
          </NavLink>
          <NavLink to="/cart" aria-label={`Bag, ${cartCount} items`} className="bag-action">
            <BagIcon />
            <span>Bag</span>
            <span className="action-count bag-count">{cartCount > 99 ? "99+" : cartCount}</span>
          </NavLink>
          <details className="profile-menu">
            <summary className="profile-pill" aria-label={`Profile menu for ${user ? profileName : "sign in"}`}>
              <span className="profile-avatar" aria-hidden="true">{user ? initials : "A"}</span>
              <span className="profile-menu-name">{user ? profileName : "Sign in"}</span>
              <span className="profile-chevron" aria-hidden="true">⌄</span>
            </summary>
            <div className="profile-dropdown">
              {user ? (
                <>
                  <p className="profile-dropdown-name">{profileName}</p>
                  <NavLink to="/account" onClick={closeProfileMenu}>My account</NavLink>
                  <NavLink to="/orders" onClick={closeProfileMenu}>My orders</NavLink>
                  {profile?.role === "admin" && <NavLink to="/admin" onClick={closeProfileMenu}>Studio dashboard</NavLink>}
                </>
              ) : (
                <>
                  <NavLink to="/login" onClick={closeProfileMenu}>Sign in</NavLink>
                  <NavLink to="/register" onClick={closeProfileMenu}>Create an account</NavLink>
                </>
              )}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
