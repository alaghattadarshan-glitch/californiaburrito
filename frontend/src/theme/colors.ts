/**
 * Shared ordered Burger Town chart palette.
 * Backed by CSS custom properties on :root so colors are defined in one place.
 */
export const CHART_PALETTE = [
  "var(--chart-1)", // Ketchup red (#D62828)
  "var(--chart-2)", // Mustard (#F4A300)
  "var(--chart-3)", // Lettuce green (#3F7D4E)
  "var(--chart-4)", // Bun brown (#A0522D)
  "var(--chart-5)", // Teal (#2A9D8F)
  "var(--chart-6)", // Plum (#7B3F61)
  "var(--chart-7)", // Slate (#5C6B7A)
] as const;

const CATEGORY_COLOR_INDEX: Record<string, number> = {
  // Outlets
  Koramangala: 0,
  Indiranagar: 1,
  "HSR Layout": 2,
  Whitefield: 3,
  "JP Nagar": 4,
  "MG Road": 5,
  // Order types
  "Dine-In": 0,
  Delivery: 1,
  Takeaway: 2,
  // Settlements
  "Cash/Card/Coupon": 0,
  ZomatoPay: 1,
  SwiggyPay: 2,
  Dineout: 3,
  // Menu groups
  Burgers: 0,
  Combos: 1,
  Sides: 2,
  Drinks: 3,
  Wraps: 4,
  Desserts: 5,
  Extras: 6,
};

export function getCategoryColor(name: string, fallbackIndex = 0): string {
  const idx = CATEGORY_COLOR_INDEX[name] ?? fallbackIndex;
  return CHART_PALETTE[idx % CHART_PALETTE.length];
}
