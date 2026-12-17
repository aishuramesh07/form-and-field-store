import { useState } from "react";
import { Link } from "react-router-dom";
import ProductGrid from "../components/ProductGrid.jsx";
import { useShop } from "../context/ShopContext.jsx";
import {
  filterProductsByCategory,
  filterProductsBySearch,
  getProductCategories,
  getProductSubcategories,
  sortProductsByName,
} from "../data/productCatalog.js";

export default function Home() {
  const {
    products,
    productsLoading,
    productsError,
    backInStockAlerts,
    dismissBackInStockAlert,
    stockNotificationError,
  } = useShop();
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedSubcategory, setSelectedSubcategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const categories = getProductCategories(products);
  const subcategories = getProductSubcategories(activeCategory);
  const categoryProducts = filterProductsByCategory(products, activeCategory, selectedSubcategory);
  const visibleProducts = sortProductsByName(filterProductsBySearch(categoryProducts, searchQuery));

  return (
    <>
      {stockNotificationError && (
        <p className="notice notice-error stock-notification-error" role="alert">{stockNotificationError}</p>
      )}
      {backInStockAlerts.map((alert) => (
        <aside className="back-in-stock-banner" key={alert.id} role="status">
          <p><strong>Good news!</strong> {alert.productName} is back in stock.</p>
          <Link to={`/products/${alert.productId}`}>View Item <span aria-hidden="true">→</span></Link>
          <button
            type="button"
            onClick={() => dismissBackInStockAlert(alert.id)}
            aria-label={`Dismiss ${alert.productName} back-in-stock notification`}
          >
            ×
          </button>
        </aside>
      ))}
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Good things, made to last</p>
          <h1>Make room for<br /><em>the everyday.</em></h1>
          <p>Considered objects for the rituals and routines that make a life.</p>
          <a className="button button-light" href="#collection">Shop the collection <span aria-hidden="true">↗</span></a>
        </div>
        <div className="hero-image" role="img" aria-label="Warm, thoughtfully designed living space" />
        <span className="hero-note">Objects with a little more meaning.</span>
      </section>

      <section className="collection section-wrap" id="collection">
        <div className="section-heading">
          <div>
            <p className="eyebrow">The considered collection</p>
            <h2>Everyday, elevated.</h2>
          </div>
          <p className="section-note">Well-made essentials, chosen to bring a little joy to the ordinary.</p>
        </div>
        <div
          className={subcategories.length ? "category-tabs category-tabs-with-subcategories" : "category-tabs"}
          aria-label="Filter products by category"
        >
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className={activeCategory === category ? "category-tab active" : "category-tab"}
              onClick={() => {
                setActiveCategory(category);
                setSelectedSubcategory("All");
              }}
              aria-pressed={activeCategory === category}
            >
              {category}
            </button>
          ))}
        </div>
        {subcategories.length > 0 && (
          <div className="subcategory-tabs" aria-label={`Filter ${activeCategory.toLowerCase()} by subcategory`}>
            {["All", ...subcategories].map((subcategory) => (
              <button
                key={subcategory}
                type="button"
                className={selectedSubcategory === subcategory ? "subcategory-tab active" : "subcategory-tab"}
                onClick={() => setSelectedSubcategory(subcategory)}
                aria-pressed={selectedSubcategory === subcategory}
              >
                {subcategory}
              </button>
            ))}
          </div>
        )}
        <div className="product-search" role="search">
          <label htmlFor="product-search">Search products</label>
          <div className="product-search-control">
            <span aria-hidden="true">⌕</span>
            <input
              id="product-search"
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by name or category"
              autoComplete="off"
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery("")} aria-label="Clear product search">
                ×
              </button>
            )}
          </div>
        </div>
        {productsLoading && <div className="notice" role="status">Loading the collection…</div>}
        {!productsLoading && productsError && <div className="notice notice-error" role="alert">{productsError}</div>}
        {!productsLoading && !productsError && searchQuery.trim() && visibleProducts.length === 0 && (
          <div className="notice" role="status">No products match “{searchQuery.trim()}”.</div>
        )}
        {!productsLoading && !productsError && !searchQuery.trim() && categoryProducts.length === 0 && (
          <div className="notice">There are no products in this collection yet.</div>
        )}
        {!productsLoading && !productsError && visibleProducts.length > 0 && <ProductGrid products={visibleProducts} />}
      </section>

      <section className="promise-band">
        <span>Made for real life</span><span aria-hidden="true">✳</span>
        <span>Thoughtful materials</span><span aria-hidden="true">✳</span>
        <span>Less, but better</span>
      </section>
    </>
  );
}
