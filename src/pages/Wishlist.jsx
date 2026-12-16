import EmptyState from "../components/EmptyState.jsx";
import ProductGrid from "../components/ProductGrid.jsx";
import { useShop } from "../context/ShopContext.jsx";

export default function Wishlist() {
  const { wishlist } = useShop();
  if (!wishlist.length) {
    return <EmptyState title="Nothing saved just yet." message="Tap the little heart on anything you love and it'll be here." />;
  }
  return (
    <section className="section-wrap content-page">
      <p className="eyebrow">The keepers</p>
      <h1>Your wishlist</h1>
      <ProductGrid products={wishlist} />
    </section>
  );
}
