export function getRetailMrp(price, mrp) {
  const directPrice = Number(price);
  const storedMrp = Number(mrp);
  return Number.isFinite(storedMrp) && storedMrp >= directPrice
    ? storedMrp
    : Math.round(directPrice * 1.4);
}

export function getDirectSavings(price, mrp) {
  return Math.max(0, getRetailMrp(price, mrp) - Number(price));
}
