/** Placeholder fee settings until the backend supplies real ones. */
export const PRICING = { platformFee: 29, taxRate: 0.18 };

export interface Bill {
  service: number;
  platformFee: number;
  tax: number;
  discount: number;
  total: number;
}

export function buildBill(service: number, discount = 0): Bill {
  const platformFee = PRICING.platformFee;
  const tax = Math.round(platformFee * PRICING.taxRate);
  return { service, platformFee, tax, discount, total: service + platformFee + tax - discount };
}

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
