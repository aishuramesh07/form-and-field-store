import assert from "node:assert/strict";
import test from "node:test";
import { getProductShareData } from "./productSharing.js";

test("builds product share links and pricing text from the direct price and MRP", () => {
  const share = getProductShareData({
    id: "mug & cup",
    name: "Everyday Ceramic Mug",
    price: 299,
    mrp: 449,
  }, "https://shop.example");

  assert.equal(share.url, "https://shop.example/products/mug%20%26%20cup");
  assert.equal(share.mrp, 449);
  assert.equal(share.savings, 150);
  assert.equal(share.savingsPercent, 33);
  assert.match(share.message, /₹299/);
  assert.match(share.message, /₹150/);

  const whatsapp = new URL(share.whatsappUrl);
  assert.equal(whatsapp.origin, "https://wa.me");
  assert.equal(whatsapp.searchParams.get("text"), `${share.message}\n${share.url}`);

  const twitter = new URL(share.twitterUrl);
  assert.equal(twitter.origin, "https://twitter.com");
  assert.equal(twitter.pathname, "/intent/tweet");
  assert.equal(twitter.searchParams.get("text"), share.message);
  assert.equal(twitter.searchParams.get("url"), share.url);
});
