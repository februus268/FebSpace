"use client";
import { createContext, useContext, useState, useEffect } from "react";
type Cart = { ids: number[]; toggle: (id: number) => void };
const Context = createContext<Cart | null>(null);
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [ids, set] = useState<number[]>([0, 3]);
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem("feb.cart") ?? "null");
      if (Array.isArray(data) && data.every(Number.isInteger)) set(data);
    } catch {}
  }, []);
  function toggle(id: number) {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    set(next);
    try {
      localStorage.setItem("feb.cart", JSON.stringify(next));
    } catch {}
  }
  return (
    <Context.Provider value={{ ids, toggle }}>{children}</Context.Provider>
  );
}
export function useCart() {
  const cart = useContext(Context);
  if (!cart) throw Error("CartProvider missing");
  return cart;
}
