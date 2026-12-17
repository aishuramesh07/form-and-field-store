import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getStockStatus } from "../data/inventory.js";
import { getDefaultProductSize } from "../data/sizing.js";
import { useShop } from "../context/ShopContext.jsx";
import { formatCurrency } from "../lib/currency.js";
import ProductImageSpotlight from "./ProductImageSpotlight.jsx";
import ShareProductModal from "./ShareProductModal.jsx";
import NotifyMeButton from "./NotifyMeButton.jsx";

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7h14v-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 8h14l1 13H4L5 8Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9 9V6a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export default function ProductCard({ product }) {
  const { cart, addToCart, toggleWishlist, isWishlisted } = useShop();
  const navigate = useNavigate();
  const [added, setAdded] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const addedTimer = useRef(null);
  const saved = isWishlisted(product.id);
  const stock = getStockStatus(product.stock);
  const bagQuantity = cart
    .filter((item) => item.id === product.id)
    .reduce((total, item) => total + item.quantity, 0);
  const canAdd = stock.available > bagQuantity;
  const rating = Number.isFinite(Number(product.rating)) ? Number(product.rating) : 4.8;
  const reviewsCount = Number.isFinite(Number(product.reviewsCount)) ? Number(product.reviewsCount) : 120;

  useEffect(() => () => {
    window.clearTimeout(addedTimer.current);
  }, []);

  function handleAddToBag() {
    if (!canAdd) return;
    addToCart(product, 1, getDefaultProductSize(product));
    window.clearTimeout(addedTimer.current);
    setAdded(true);
    addedTimer.current = window.setTimeout(() => setAdded(false), 1800);
  }

  function handleBuyNow() {
    if (!canAdd) return;
    addToCart(product, 1, getDefaultProductSize(product));
    navigate("/cart");
    window.scrollTo(0, 0);
  }

  return (
    <article className="product-card">
      <ProductImageSpotlight className="product-image-wrap">
        <Link to={`/products/${product.id}`} aria-label={`View ${product.name}`}>
          <div className="product-image-glow-frame product-image-glow-frame-card">
            <img className="product-image" src={product.image} alt={product.name} loading="lazy" />
          </div>
        </Link>
        {product.badge && <span className="product-badge">{product.badge}</span>}
        <button
          className={`save-button${saved ? " is-saved" : ""}`}
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
        >
          {saved ? "♥" : "♡"}
        </button>
        <button className="product-share-button" type="button" onClick={() => setShareOpen(true)} aria-label={`Share ${product.name}`}>
          <ShareIcon />
        </button>
      </ProductImageSpotlight>
      <div className="product-card-content">
        <div className="product-info">
          <div className="product-card-heading">
            <p className="eyebrow">{product.category}</p>
            <Link className="product-name" to={`/products/${product.id}`}>{product.name}</Link>
          </div>
          <span className="product-price">{formatCurrency(product.price)}</span>
        </div>
        <p className="product-card-description">{product.description}</p>
        <div className="product-rating-row">
          <p className="product-rating" aria-label={`Rated ${rating.toFixed(1)} out of 5 from ${reviewsCount} reviews`}>
            <span aria-hidden="true">★</span> {rating.toFixed(1)} <span className="product-review-count">({reviewsCount})</span>
          </p>
          <Link className="product-details-link" to={`/products/${product.id}`}>View Details</Link>
        </div>
        <p className={`product-stock-status product-stock-${stock.tone}`} aria-live="polite">
          {stock.label}
        </p>
        <div className="product-card-actions">
          {stock.available === 0
            ? <NotifyMeButton product={product} />
            : (
              <>
                <button
                  className="product-add-button"
                  type="button"
                  onClick={handleAddToBag}
                  disabled={!canAdd}
                >
                  <BagIcon />
                  {!canAdd ? "Stock limit reached" : added ? "Added to Bag ✓" : "Add to Bag"}
                </button>
                <button
                  className="product-buy-button"
                  type="button"
                  onClick={handleBuyNow}
                  disabled={!canAdd}
                >
                  Buy Now
                </button>
              </>
            )}
        </div>
      </div>
      {shareOpen && <ShareProductModal product={product} onClose={() => setShareOpen(false)} />}
    </article>
  );
}
