"use server";

import { isShopLocale } from "@/i18n/config";
import { currentCustomer } from "@/lib/auth/session";
import { getCartProducts, getCartSuggestions, type ProductCard } from "./catalog";
import { createOrder, type CheckoutInput, type CheckoutResult } from "./checkout";

export async function loadSuggestions(locale: string, ids: number[]): Promise<ProductCard[]> {
  if (!isShopLocale(locale) || !Array.isArray(ids)) return [];
  return getCartSuggestions(locale, ids.map(Number));
}

export async function loadCart(locale: string, ids: number[]): Promise<ProductCard[]> {
  if (!isShopLocale(locale) || !Array.isArray(ids)) return [];
  return getCartProducts(locale, ids.map(Number));
}

export type { CheckoutInput, CheckoutResult } from "./checkout";

/** Checkout form: creates an order for the signed-in customer or a guest. */
export async function placeOrder(input: CheckoutInput): Promise<CheckoutResult> {
  return createOrder(await currentCustomer(), input);
}
