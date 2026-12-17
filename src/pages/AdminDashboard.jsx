import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchAdminProducts, fetchOrders, fetchCustomerFeedback, fetchStockNotificationCounts, createProduct, updateProduct, deleteProduct, updateOrderStatus, uploadProductImage } from "../lib/storeApi.js";
import { isSupabaseConfigured } from "../lib/supabase.js";
import { getPaymentMethodLabel } from "../data/paymentMethods.js";
import { getProductSubcategories, sortProductsByName } from "../data/productCatalog.js";
import { getOrderStatusLabel, ORDER_STATUS_OPTIONS } from "../data/orderTracking.js";
import { formatCurrency } from "../lib/currency.js";

const emptyProduct = {
  name: "",
  category: "",
  subcategory: "",
  price: "",
  mrp: "",
  stock: "",
  description: "",
  image: "",
  color: "",
  badge: "",
  active: true,
};

function getSku(product) {
  const id = String(product.id || "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toUpperCase();
  return `FF-${id || "NEW"}`.slice(0, 24);
}

function formatDeliveryDate(value) {
  if (!value) return "Not selected";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

function formatShippingAddress(address = {}) {
  return [address.line1, address.city, address.region, address.postal_code, address.country]
    .filter(Boolean)
    .join(", ");
}

export default function AdminDashboard() {
  const { user, profile, loading, profileLoading, profileError } = useAuth();
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customerFeedback, setCustomerFeedback] = useState([]);
  const [stockNotificationCounts, setStockNotificationCounts] = useState({});
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyProduct);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [activeView, setActiveView] = useState("dashboard");
  const formRef = useRef(null);

  useEffect(() => {
    if (loading || profileLoading || !user || profile?.role !== "admin") {
      setBusy(false);
      return undefined;
    }

    let active = true;
    setBusy(true);
    setError("");
    Promise.all([fetchAdminProducts(), fetchOrders(), fetchCustomerFeedback(), fetchStockNotificationCounts()])
      .then(([nextProducts, nextOrders, nextFeedback, nextNotificationCounts]) => {
        if (!active) return;
        setProducts(nextProducts);
        setOrders(nextOrders);
        setCustomerFeedback(nextFeedback);
        setStockNotificationCounts(nextNotificationCounts);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load studio data.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => { active = false; };
  }, [user, profile?.role, loading, profileLoading]);

  function startEditing(product) {
    setEditingId(product.id);
    setForm({
      ...product,
      subcategory: product.subcategory || "",
      price: String(product.price),
      mrp: product.mrp === null || product.mrp === undefined ? "" : String(product.mrp),
      stock: product.stock === null || product.stock === undefined ? "" : String(product.stock),
    });
    setMessage("");
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function resetForm() {
    if (uploadingImage) return;
    setEditingId(null);
    setForm(emptyProduct);
  }

  async function handleImageUpload(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setError("");
    setMessage("");
    setUploadingImage(true);
    try {
      const imageUrl = await uploadProductImage(file);
      setForm((current) => ({ ...current, image: imageUrl }));
      setMessage("Image uploaded. Save the product to keep it.");
    } catch (uploadError) {
      setError(uploadError.message || "Unable to upload the product image.");
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleProductSubmit(event) {
    event.preventDefault();
    if (uploadingImage) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const product = {
        ...form,
        id: editingId || crypto.randomUUID(),
        subcategory: getProductSubcategories(form.category).includes(form.subcategory) ? form.subcategory : "",
        price: Number(form.price),
        mrp: form.mrp === "" ? null : Number(form.mrp),
        stock: Number(form.stock),
      };
      if (editingId) {
        await updateProduct(editingId, product);
        setMessage("Product updated.");
      } else {
        await createProduct(product);
        setMessage("Product added.");
      }
      setProducts(await fetchAdminProducts());
      resetForm();
    } catch (saveError) {
      setError(saveError.message || "Unable to save product.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(product) {
    if (!window.confirm(`Delete "${product.name}" from the catalog?`)) return;
    setError("");
    setMessage("");
    try {
      await deleteProduct(product.id);
      setProducts((current) => current.filter((item) => item.id !== product.id));
      if (editingId === product.id) resetForm();
      setMessage("Product deleted.");
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete product.");
    }
  }

  async function handleStatusChange(orderId, status) {
    setUpdatingOrderId(orderId);
    setError("");
    setMessage("");
    try {
      const updatedOrder = await updateOrderStatus(orderId, status);
      setOrders((current) => current.map((order) => order.id === orderId ? { ...order, ...updatedOrder } : order));
      setMessage("Order status updated.");
    } catch (updateError) {
      setError(updateError.message || "Unable to update order status.");
    } finally {
      setUpdatingOrderId(null);
    }
  }

  if (!isSupabaseConfigured) {
    return <section className="section-wrap content-page"><p className="notice notice-error">Configure Supabase environment variables and apply the database schema to open Studio.</p></section>;
  }
  if (loading || profileLoading || busy) return <div className="page-loading" role="status">Loading studio…</div>;
  if (!user) {
    return (
      <section className="empty-state">
        <span className="empty-icon" aria-hidden="true">✳</span>
        <h2>Sign in to enter the studio.</h2>
        <p>Product and order management is available to authorized store admins.</p>
        <Link className="button button-dark" to="/login">Sign in</Link>
      </section>
    );
  }
  if (profileError) return <section className="section-wrap content-page"><p className="notice notice-error" role="alert">{profileError}</p></section>;
  if (profile?.role !== "admin") {
    return (
      <section className="empty-state">
        <span className="empty-icon" aria-hidden="true">✳</span>
        <h2>This studio is for the store team.</h2>
        <p>Your account does not have the admin role.</p>
        <Link className="text-link" to="/account">Back to your account →</Link>
      </section>
    );
  }

  const sales = orders.reduce((total, order) => total + Number(order.total), 0);
  const sortedProducts = sortProductsByName(products);
  const lowStockProducts = sortedProducts.filter((product) => Number(product.stock) <= 10);
  const customerEmails = new Set(
    orders.map((order) => order.customer_email).filter((email) => typeof email === "string" && email.trim())
  );
  const salesByMonth = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setMonth(date.getMonth() - (5 - index));
    const month = date.getMonth();
    const year = date.getFullYear();
    const label = date.toLocaleDateString(undefined, { month: "short" });
    const value = orders.reduce((total, order) => {
      const orderDate = new Date(order.created_at);
      return orderDate.getMonth() === month && orderDate.getFullYear() === year
        ? total + Number(order.total || 0)
        : total;
    }, 0);
    return { label, value };
  });
  const maxMonthlySales = Math.max(1, ...salesByMonth.map((month) => month.value));

  return (
    <section className="section-wrap content-page admin-page">
      <div className="admin-heading">
        <div>
          <p className="eyebrow">Store overview</p>
          <h1>Studio dashboard</h1>
        </div>
        <span className="status-pill">Admin access</span>
      </div>
      <p className="admin-intro">Manage the live catalog and keep customers up to date on their orders.</p>
      {(error || message) && <p className={error ? "notice notice-error" : "notice"} role={error ? "alert" : "status"}>{error || message}</p>}

      <div className="admin-tabs" role="tablist" aria-label="Admin views">
        <button
          type="button"
          role="tab"
          aria-selected={activeView === "dashboard"}
          className={activeView === "dashboard" ? "admin-tab active" : "admin-tab"}
          onClick={() => setActiveView("dashboard")}
        >
          Dashboard
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeView === "inventory"}
          className={activeView === "inventory" ? "admin-tab active" : "admin-tab"}
          onClick={() => setActiveView("inventory")}
        >
          Inventory
        </button>
      </div>

      {activeView === "dashboard" && (
        <>
          <div className="stats-grid admin-stats-grid">
            <article className="stat-card"><span>Total Sales</span><strong>{formatCurrency(sales)}</strong><small>Gross order total</small></article>
            <article className="stat-card"><span>Total Orders</span><strong>{orders.length}</strong><small>All customer orders</small></article>
            <article className="stat-card"><span>Total Customers</span><strong>{customerEmails.size}</strong><small>Unique customers</small></article>
            <article className="stat-card"><span>Low Stock Items</span><strong>{lowStockProducts.length}</strong><small>10 units or fewer</small></article>
          </div>

          <div className="admin-dashboard-grid">
            <section className="admin-panel sales-overview">
              <div className="panel-heading"><h2>Sales Overview</h2><span className="muted">Last 6 months</span></div>
              <div className="sales-chart" role="img" aria-label="Monthly sales bar chart">
                {salesByMonth.map((month) => (
                  <div className="sales-chart-column" key={`${month.label}-${month.value}`}>
                    <span className="sales-chart-value">{month.value ? formatCurrency(month.value) : "—"}</span>
                    <div className="sales-chart-track">
                      <div
                        className="sales-chart-bar"
                        style={{ height: `${Math.max(month.value ? 8 : 2, (month.value / maxMonthlySales) * 100)}%` }}
                      />
                    </div>
                    <span className="sales-chart-label">{month.label}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="admin-panel stock-summary">
              <div className="panel-heading"><h2>Quick Stock Summary</h2></div>
              {lowStockProducts.slice(0, 5).map((product) => (
                <button
                  type="button"
                  className="stock-summary-row"
                  key={product.id}
                  onClick={() => {
                    setActiveView("inventory");
                    window.setTimeout(() => startEditing(product), 0);
                  }}
                >
                  <span>
                    <strong>{product.name}</strong>
                    <small>{getSku(product)}</small>
                  </span>
                  <span className={Number(product.stock) === 0 ? "stock-count stock-out" : "stock-count"}>{product.stock} left</span>
                </button>
              ))}
              {lowStockProducts.length === 0 && <p className="muted">All products have healthy stock levels.</p>}
            </section>
          </div>
        </>
      )}

      {activeView === "inventory" && (
      <section className="admin-panel" ref={formRef}>
        <div className="panel-heading">
          <h2>{editingId ? "Edit product" : "Add a product"}</h2>
          <Link to="/" className="text-link">View storefront →</Link>
        </div>
        <form className="admin-product-form" onSubmit={handleProductSubmit}>
          <label>Product name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
          <label>Category<input value={form.category} onChange={(event) => setForm({
            ...form,
            category: event.target.value,
            subcategory: getProductSubcategories(event.target.value).includes(form.subcategory) ? form.subcategory : "",
          })} required /></label>
          {getProductSubcategories(form.category).length > 0 && (
            <label>
              Subcategory (optional)
              <select value={form.subcategory} onChange={(event) => setForm({ ...form, subcategory: event.target.value })}>
                <option value="">Select a subcategory</option>
                {getProductSubcategories(form.category).map((subcategory) => (
                  <option value={subcategory} key={subcategory}>{subcategory}</option>
                ))}
              </select>
            </label>
          )}
          <label>Price (INR)<input type="number" min="0.01" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} required /></label>
          <label>Traditional retail MRP (optional)<input type="number" min={form.price || "0"} step="0.01" value={form.mrp} onChange={(event) => setForm({ ...form, mrp: event.target.value })} /></label>
          <label>Stock quantity<input type="number" min="0" step="1" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} required /></label>
          <label>Color / finish<input value={form.color} onChange={(event) => setForm({ ...form, color: event.target.value })} /></label>
          <div className="admin-image-fields admin-form-wide">
            <label>
              Image URL
              <input
                type="url"
                value={form.image}
                onChange={(event) => setForm({ ...form, image: event.target.value })}
                required
                disabled={uploadingImage}
              />
            </label>
            <div className="admin-image-picker">
              <label>
                Upload Photo from Device
                <input type="file" accept="image/*" onChange={handleImageUpload} disabled={uploadingImage || saving} />
              </label>
              {uploadingImage && <small role="status">Uploading image…</small>}
              {form.image && (
                <figure className="admin-image-preview">
                  <img src={form.image} alt="Product image preview" />
                  <figcaption>Live image preview</figcaption>
                </figure>
              )}
            </div>
          </div>
          <label className="admin-form-wide">Description<textarea rows="3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required /></label>
          <label>Badge (optional)<input value={form.badge} onChange={(event) => setForm({ ...form, badge: event.target.value })} /></label>
          <label className="admin-checkbox"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} /> Visible in storefront</label>
          <div className="admin-form-actions">
            <button type="submit" className="button button-dark" disabled={saving || uploadingImage}>{saving ? "Saving…" : uploadingImage ? "Uploading image…" : editingId ? "Save changes" : "Add product"}</button>
            {editingId && <button type="button" className="button button-outline" onClick={resetForm} disabled={uploadingImage}>Cancel</button>}
          </div>
        </form>

        <div className="inventory-heading">
          <div>
            <p className="eyebrow">Catalog</p>
            <h2 className="admin-subheading">Inventory Management</h2>
          </div>
          <button type="button" className="button button-dark" onClick={() => { resetForm(); formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
            + Add New Product
          </button>
        </div>
        <div className="inventory-table" role="table" aria-label="Product inventory">
          <div className="inventory-table-head" role="row">
            <span role="columnheader">SKU</span>
            <span role="columnheader">Product Name</span>
            <span role="columnheader">Stock</span>
            <span role="columnheader">Price</span>
            <span role="columnheader">Action</span>
          </div>
          {sortedProducts.map((product) => (
            <div className="inventory-table-row" role="row" key={product.id}>
              <span role="cell" className="inventory-sku">{getSku(product)}</span>
              <span role="cell" className="inventory-product-name">
                <img src={product.image} alt="" />
                <span>
                  <strong>{product.name}</strong>
                  <small>{product.category}{product.subcategory ? ` · ${product.subcategory}` : ""}</small>
                </span>
              </span>
              <span role="cell" className={Number(product.stock) <= 10 ? "inventory-stock low" : "inventory-stock"}>{product.stock}</span>
              <strong role="cell">{formatCurrency(product.price)}</strong>
              <span role="cell" className="inventory-actions">
                <button className="text-button" type="button" onClick={() => startEditing(product)} disabled={uploadingImage}>Edit</button>
                <button className="text-button danger-link" type="button" onClick={() => handleDeleteProduct(product)} disabled={uploadingImage}>Delete</button>
              </span>
            </div>
          ))}
          {products.length === 0 && <p className="muted">No products in the catalog.</p>}
        </div>
      </section>
      )}

      {activeView === "dashboard" && (
      <>
      <section className="admin-panel admin-orders-panel">
        <div className="panel-heading"><h2>Customer orders</h2></div>
        {orders.map((order) => (
          <article className="admin-order" key={order.id}>
            <div className="admin-order-main">
              <strong>#{order.id.slice(0, 8).toUpperCase()} · {order.customer_name}</strong>
              <span>{order.customer_email}</span>
              <small>Status: {getOrderStatusLabel(order.status)}</small>
              {order.status === "cancelled" && (
                <small>Cancellation reason: {order.cancellation_reason || "Not provided"}</small>
              )}
              <small>{new Date(order.created_at).toLocaleString()}</small>
              <small>{order.items?.length ?? 0} line items · {formatCurrency(order.total)}</small>
              <div className="admin-order-items">
                {(order.items || []).map((item, index) => (
                  <small key={`${item.id}-${index}`}>
                    {item.name} · Qty {item.quantity}{item.size ? ` · Size: ${item.size}` : ""}
                  </small>
                ))}
              </div>
              {order.coupon_code && <small>Coupon: {order.coupon_code} · {formatCurrency(order.discount)} off</small>}
              <small>Payment: {getPaymentMethodLabel(order.payment_method)}</small>
              <small>Delivery phone: {order.delivery_phone || "Not provided"}</small>
              <small>Delivery address: {formatShippingAddress(order.shipping_address) || "Not available"}</small>
              <small>
                Preferred delivery: {formatDeliveryDate(order.preferred_delivery_date)}
                {order.delivery_time_slot ? ` · ${order.delivery_time_slot}` : ""}
              </small>
              {order.delivery_updated_at && <span className="delivery-updated-badge">Updated</span>}
              {order.order_rating && (
                <div className="admin-order-rating">
                  <strong>Customer rating</strong>
                  <span className="order-rating-stars" aria-label={`${order.order_rating} out of 5 stars`}>
                    {"★".repeat(order.order_rating)}{"☆".repeat(5 - order.order_rating)}
                  </span>
                  {order.order_review && <p>{order.order_review}</p>}
                  {order.rated_at && <small>Rated {new Date(order.rated_at).toLocaleString()}</small>}
                </div>
              )}
            </div>
            <label>
              <span className="sr-only">Status for order {order.id}</span>
              <select value={order.status} disabled={updatingOrderId === order.id} onChange={(event) => handleStatusChange(order.id, event.target.value)}>
                {ORDER_STATUS_OPTIONS.map(({ status, label }) => <option key={status} value={status}>{label}</option>)}
              </select>
            </label>
          </article>
        ))}
        {orders.length === 0 && <p className="muted">No customer orders yet.</p>}
      </section>

      <section className="admin-panel admin-feedback-panel">
        <div className="panel-heading"><h2>Customer feedback</h2></div>
        {customerFeedback.map((entry) => (
          <article className="admin-feedback-entry" key={entry.id}>
            <div className="admin-feedback-entry-heading">
              <strong>{entry.topic}</strong>
              {entry.rating !== null && entry.rating !== undefined && (
                <span className="order-rating-stars" aria-label={`${entry.rating} out of 5 stars`}>
                  {"★".repeat(entry.rating)}{"☆".repeat(5 - entry.rating)}
                </span>
              )}
            </div>
            <p>{entry.feedback_text}</p>
            <time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString()}</time>
          </article>
        ))}
        {customerFeedback.length === 0 && <p className="muted">No feedback received yet.</p>}
      </section>
      </>
      )}
    </section>
  );
}
