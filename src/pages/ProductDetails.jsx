import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useShop } from "../context/ShopContext.jsx";
import { formatCurrency } from "../lib/currency.js";
import { getProductStock } from "../data/inventory.js";
import { getProductSizes } from "../data/sizing.js";
import { getDirectSavings, getRetailMrp } from "../data/productPricing.js";
import { fetchProductReviews, submitProductReview } from "../lib/storeApi.js";
import ProductImageSpotlight from "../components/ProductImageSpotlight.jsx";
import ShareProductModal from "../components/ShareProductModal.jsx";
import NotifyMeButton from "../components/NotifyMeButton.jsx";

const PRODUCT_TABS = [
  { id: "heritage", label: "Heritage & Materials" },
  { id: "breakdown", label: "Rupee Price Breakdown" },
  { id: "reviews", label: "Patron Reviews" },
];

const SAMPLE_REVIEWS = [
  {
    id: "sample-review-one",
    reviewer_name: "Ananya R.",
    rating: 5,
    review_text: "Thoughtful details and lovely quality. It has quickly become part of my everyday ritual.",
    created_at: "A recent note",
  },
  {
    id: "sample-review-two",
    reviewer_name: "Meera K.",
    rating: 5,
    review_text: "Beautifully made and arrived carefully wrapped. It feels special without being fussy.",
    created_at: "A recent note",
  },
];

function getSubtitle(description = "") {
  const end = description.indexOf(". ");
  return end < 0 ? description : description.slice(0, end + 1);
}

function formatReviewDate(value) {
  if (!value || value === "A recent note") return value || "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

function BagIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 8h14l1 13H4L5 8Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9 9V6a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7h14v-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TrustIcon({ kind }) {
  if (kind === "returns") {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  }
  if (kind === "quality") {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.2 1.4 2.6.1 1.1 2.3 2 1.7-.5 2.6.5 2.6-2 1.7-1.1 2.3-2.6.1L12 21l-2.2-1.4-2.6-.1-1.1-2.3-2-1.7.5-2.6-.5-2.6 2-1.7 1.1-2.3 2.6-.1L12 3Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="m8.5 12 2.2 2.2 4.8-4.8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11v10H3zM14 10h4l3 3v4h-7z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><circle cx="7" cy="18" r="1.7" fill="none" stroke="currentColor" strokeWidth="1.5" /><circle cx="18" cy="18" r="1.7" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>;
}

export default function ProductDetails() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    products,
    cart,
    productsLoading,
    productsError,
    stockNotificationError,
    addToCart,
    toggleWishlist,
    isWishlisted,
    updateProductRatings,
  } = useShop();
  const product = products.find((item) => item.id === productId);
  const sizeOptions = getProductSizes(product);
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState("");
  const [added, setAdded] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("heritage");
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const addedTimer = useRef(null);

  const stock = getProductStock(product?.stock);
  const quantityInCart = cart
    .filter((item) => item.id === productId)
    .reduce((total, item) => total + item.quantity, 0);
  const availableToAdd = Math.max(0, stock - quantityInCart);
  const selectedQuantity = Math.min(quantity, availableToAdd);
  const mrp = product ? getRetailMrp(product.price, product.mrp) : 0;
  const savings = product ? getDirectSavings(product.price, product.mrp) : 0;
  const rating = Number.isFinite(Number(product?.rating)) ? Number(product.rating) : 4.8;
  const reviewsCount = Number.isFinite(Number(product?.reviewsCount)) ? Number(product.reviewsCount) : 120;
  const wishlisted = product ? isWishlisted(product.id) : false;

  useEffect(() => {
    setQuantity(1);
    setSelectedSize("");
    setAdded(false);
    setActiveTab("heritage");
    setReviewText("");
    setReviewRating(5);
    setReviewMessage("");
  }, [productId]);

  useEffect(() => {
    setQuantity((current) => Math.min(current, Math.max(1, availableToAdd)));
  }, [availableToAdd]);

  useEffect(() => () => {
    window.clearTimeout(addedTimer.current);
  }, []);

  useEffect(() => {
    let active = true;
    setReviews([]);
    setReviewsLoading(true);
    setReviewsError("");
    fetchProductReviews(productId)
      .then((result) => { if (active) setReviews(result); })
      .catch((error) => { if (active) setReviewsError(error.message || "Unable to load product reviews."); })
      .finally(() => { if (active) setReviewsLoading(false); });
    return () => { active = false; };
  }, [productId]);

  if (productsLoading) {
    return <div className="page-loading" role="status">Loading product…</div>;
  }

  if (productsError) {
    return <div className="section-wrap content-page"><p className="notice notice-error" role="alert">{productsError}</p></div>;
  }

  if (!product) {
    return (
      <section className="section-wrap not-found">
        <p className="eyebrow">A little detour</p>
        <h1>We couldn't find that piece.</h1>
        <Link className="text-link" to="/">Back to the collection →</Link>
      </section>
    );
  }

  function handleAdd() {
    if (availableToAdd < selectedQuantity || availableToAdd === 0 || (sizeOptions.length && !selectedSize)) return;
    addToCart(product, selectedQuantity, selectedSize || null);
    setAdded(true);
    window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setAdded(false), 1800);
  }

  function handleBuyNow() {
    if (availableToAdd < selectedQuantity || availableToAdd === 0 || (sizeOptions.length && !selectedSize)) return;
    addToCart(product, selectedQuantity, selectedSize || null);
    navigate("/cart");
    window.scrollTo(0, 0);
  }

  async function handleReviewSubmit(event) {
    event.preventDefault();
    if (!user) return;
    setReviewBusy(true);
    setReviewsError("");
    setReviewMessage("");
    try {
      const result = await submitProductReview(product.id, reviewRating, reviewText.trim());
      setReviews((current) => [
        result.review,
        ...current.filter((review) => review.id !== result.review.id),
      ]);
      updateProductRatings(product.id, result.rating, result.reviews_count);
      setReviewText("");
      setReviewMessage("Thank you for sharing your thoughts.");
    } catch (error) {
      setReviewsError(error.message || "Unable to submit your review.");
    } finally {
      setReviewBusy(false);
    }
  }

  const shownReviews = reviews.length ? reviews : SAMPLE_REVIEWS;

  return (
    <section className="editorial-product-page section-wrap">
      <div className="editorial-product-hero">
        <ProductImageSpotlight className="editorial-product-image">
          <div className="product-image-glow-frame product-image-glow-frame-detail">
            <img src={product.image} alt={product.name} />
          </div>
          <span className="product-origin-pill">Small-Batch Handcrafted <span aria-hidden="true">•</span> Sustainably Sourced</span>
        </ProductImageSpotlight>

        <div className="editorial-product-summary">
          <div className="product-meta-row">
            <p className="product-category-label">{product.category}</p>
            <p className="product-detail-rating" aria-label={`Rated ${rating.toFixed(1)} out of 5 from ${reviewsCount} reviews`}>
              <span aria-hidden="true">★</span> {rating.toFixed(1)} <span className="rating-review-count">({reviewsCount} reviews)</span>
            </p>
          </div>
          <h1>{product.name}</h1>
          <p className="product-detail-subtitle">{getSubtitle(product.description)}</p>
          {product.color && <p className="product-finish"><span>Color / finish</span>{product.color}</p>}

          <section className="direct-price-card" aria-label="Direct price and savings">
            <div className="direct-price-comparison">
              <div>
                <span>Form &amp; Field Direct Price</span>
                <strong>{formatCurrency(product.price)}</strong>
              </div>
              <div className="traditional-price">
                <span>Traditional Retail MRP</span>
                <del>{formatCurrency(mrp)}</del>
              </div>
            </div>
            <div className="direct-savings-row">
              <span>Your Direct Savings:</span>
              <strong>Save {formatCurrency(savings)}</strong>
            </div>
          </section>
        </div>
      </div>

      <section className="product-story-section" aria-label="Product information">
        <div className="product-tabs" role="tablist" aria-label="Product details">
          {PRODUCT_TABS.map((tab) => (
            <button
              key={tab.id}
              id={`product-tab-${tab.id}`}
              className={`product-tab${activeTab === tab.id ? " is-active" : ""}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls="product-panel"
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          className="product-tab-panel"
          id="product-panel"
          role="tabpanel"
          aria-labelledby={`product-tab-${activeTab}`}
        >
          {activeTab === "heritage" && (
            <div className="heritage-panel">
              <p className="product-panel-eyebrow">The story behind the piece</p>
              <p className="product-full-description">{product.description}</p>
              <aside className="atelier-callout">
                <span className="atelier-mark" aria-hidden="true">✳</span>
                <div>
                  <h2>Master Atelier Craftsmanship:</h2>
                  <p>Carefully finished for lasting everyday use, then wrapped in minimal, recyclable materials before leaving our studio.</p>
                </div>
              </aside>
            </div>
          )}

          {activeTab === "breakdown" && (
            <div className="price-breakdown-panel">
              <p className="product-panel-eyebrow">Clear pricing, thoughtful value</p>
              <p className="breakdown-intro">The direct price includes the piece and its craft; eco-conscious packaging is included at no extra charge.</p>
              <dl className="price-breakdown-list">
                <div><dt>Materials &amp; Craft</dt><dd>{formatCurrency(product.price)}</dd></div>
                <div><dt>Eco Packaging</dt><dd>Included · ₹0</dd></div>
                <div><dt>Traditional Retail MRP</dt><dd><del>{formatCurrency(mrp)}</del></dd></div>
                <div className="breakdown-savings"><dt>Direct-to-You Savings vs Retail</dt><dd>−{formatCurrency(savings)}</dd></div>
                <div className="breakdown-total"><dt>Form &amp; Field Direct Price</dt><dd>{formatCurrency(product.price)}</dd></div>
              </dl>
            </div>
          )}

          {activeTab === "reviews" && (
            <div className="patron-reviews-panel">
              <div className="reviews-heading-row">
                <div>
                  <p className="product-panel-eyebrow">Notes from the community</p>
                  <h2>Patron Reviews</h2>
                </div>
                <strong className="reviews-average"><span aria-hidden="true">★</span> {rating.toFixed(1)} <small>({reviewsCount})</small></strong>
              </div>
              {reviewsLoading && <p className="reviews-loading" role="status">Loading recent reviews…</p>}
              {reviewsError && <p className="notice notice-error review-notice" role="alert">{reviewsError}</p>}
              {!reviews.length && <p className="sample-reviews-note">Sample customer notes</p>}
              <div className="patron-review-list">
                {shownReviews.map((review) => (
                  <article className="patron-review" key={review.id}>
                    <div className="patron-review-heading">
                      <strong>{review.reviewer_name}</strong>
                      <span className="patron-review-stars" aria-label={`${review.rating} out of 5 stars`}>
                        {"★".repeat(Number(review.rating))}
                      </span>
                    </div>
                    <p>{review.review_text}</p>
                    <small>{formatReviewDate(review.created_at)}</small>
                  </article>
                ))}
              </div>

              {user ? (
                <form className="product-review-form" onSubmit={handleReviewSubmit}>
                  <h3>Leave a quick review</h3>
                  <fieldset className="review-rating-picker">
                    <legend>Your rating</legend>
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        className={value <= reviewRating ? "is-selected" : ""}
                        aria-label={`${value} star${value === 1 ? "" : "s"}`}
                        aria-pressed={reviewRating === value}
                        onClick={() => setReviewRating(value)}
                      >
                        ★
                      </button>
                    ))}
                  </fieldset>
                  <label>
                    Your thoughts
                    <textarea
                      value={reviewText}
                      onChange={(event) => setReviewText(event.target.value)}
                      minLength={10}
                      maxLength={500}
                      rows={3}
                      placeholder="What do you love about this piece?"
                      required
                    />
                  </label>
                  {reviewMessage && <p className="review-success" role="status">{reviewMessage}</p>}
                  <button className="review-submit-button" type="submit" disabled={reviewBusy}>
                    {reviewBusy ? "Submitting…" : "Submit Review"}
                  </button>
                </form>
              ) : (
                <p className="review-sign-in">Have this piece? <Link to="/login">Sign in</Link> to share a review.</p>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="product-purchase-panel" aria-label="Choose quantity and add to bag">
        {sizeOptions.length > 0 && (
          <fieldset className="product-size-selector">
            <legend>Choose a size{selectedSize ? ` · ${selectedSize}` : ""}</legend>
            <div className="product-size-options">
              {sizeOptions.map((size) => (
                <button
                  key={size}
                  type="button"
                  className={selectedSize === size ? "product-size-option is-selected" : "product-size-option"}
                  onClick={() => setSelectedSize(size)}
                  aria-pressed={selectedSize === size}
                >
                  {size}
                </button>
              ))}
            </div>
            {!selectedSize && <span className="product-size-hint">Select a size before adding this item.</span>}
          </fieldset>
        )}
        <div className="quantity-stock-row">
          <span className="quantity-label">Quantity:</span>
          <div className="editorial-quantity-stepper" aria-label="Product quantity">
            <button
              type="button"
              onClick={() => setQuantity((current) => Math.max(1, current - 1))}
              disabled={availableToAdd === 0 || selectedQuantity <= 1}
              aria-label="Decrease quantity"
            >
              −
            </button>
            <span aria-live="polite">{selectedQuantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((current) => Math.min(availableToAdd, current + 1))}
              disabled={availableToAdd === 0 || selectedQuantity >= availableToAdd}
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
          <span className={`detail-live-stock${stock === 0 ? " is-out-of-stock" : ""}`} aria-live="polite">
            {stock === 0 ? "Out of Stock" : `(${stock} units available in current batch)`}
          </span>
        </div>
        <div className="product-detail-action-row">
          {stock === 0
            ? <NotifyMeButton product={product} variant="detail" />
            : (
              <div className="detail-purchase-buttons">
                <button
                  className="detail-add-to-bag"
                  type="button"
                  onClick={handleAdd}
                  disabled={availableToAdd === 0 || (sizeOptions.length > 0 && !selectedSize)}
                >
                  <BagIcon />
                  {availableToAdd === 0
                    ? "Stock limit reached"
                    : sizeOptions.length > 0 && !selectedSize
                      ? "Choose a size"
                      : `Add to Bag • ${formatCurrency(product.price * selectedQuantity)}`}
                </button>
                <button
                  className="detail-buy-now"
                  type="button"
                  onClick={handleBuyNow}
                  disabled={availableToAdd === 0 || (sizeOptions.length > 0 && !selectedSize)}
                >
                  Buy Now
                </button>
              </div>
            )}
          <button
            className={`detail-round-action${wishlisted ? " is-wishlisted" : ""}`}
            type="button"
            onClick={() => toggleWishlist(product)}
            aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          >
            {wishlisted ? "♥" : "♡"}
          </button>
          <button className="detail-round-action" type="button" onClick={() => setShareOpen(true)} aria-label={`Share ${product.name}`}>
            <ShareIcon />
          </button>
        </div>
        {stockNotificationError && <p className="notify-me-error notify-me-context-error" role="alert">{stockNotificationError}</p>}
        {added && <p className="detail-added-message" role="status">Added to your bag.</p>}
      </section>

      <footer className="product-trust-strip" aria-label="Shopping promises">
        <span><TrustIcon kind="delivery" /> Free Over ₹250</span>
        <span><TrustIcon kind="returns" /> 7-Day Returns</span>
        <span><TrustIcon kind="quality" /> Quality Certified</span>
      </footer>
      {shareOpen && <ShareProductModal product={product} onClose={() => setShareOpen(false)} />}
    </section>
  );
}
