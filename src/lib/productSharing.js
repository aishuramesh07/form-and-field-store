import { getDirectSavings, getRetailMrp } from "../data/productPricing.js";
import { formatCurrency } from "./currency.js";

export function getProductShareData(product, origin = window.location.origin) {
  const price = Number(product.price);
  const mrp = getRetailMrp(price, product.mrp);
  const savings = getDirectSavings(price, product.mrp);
  const savingsPercent = mrp > 0 ? Math.round((savings / mrp) * 100) : 0;
  const url = new URL(`/products/${encodeURIComponent(product.id)}`, origin).toString();
  const message = `Discover ${product.name} from Form & Field. Direct price: ${formatCurrency(price)}; save ${formatCurrency(savings)} (${savingsPercent}% off).`;
  const whatsappUrl = new URL("https://wa.me/");
  whatsappUrl.searchParams.set("text", `${message}\n${url}`);
  const twitterUrl = new URL("https://twitter.com/intent/tweet");
  twitterUrl.searchParams.set("text", message);
  twitterUrl.searchParams.set("url", url);

  return {
    url,
    mrp,
    savings,
    savingsPercent,
    message,
    whatsappUrl: whatsappUrl.toString(),
    twitterUrl: twitterUrl.toString(),
  };
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const input = document.createElement("textarea");
  input.value = text;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();

  try {
    if (typeof document.execCommand !== "function" || !document.execCommand("copy")) {
      throw new Error("Clipboard access is unavailable.");
    }
  } finally {
    input.remove();
  }
}
