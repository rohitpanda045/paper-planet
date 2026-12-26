import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export interface Seller {
  id: number;
  name: string;
  email: string;
  store_name: string;
  phone?: string;
}

interface AuthContextType {
  seller: Seller | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; password: string; store_name: string; phone?: string }) => Promise<void>;
  logout: () => Promise<void>;
}

const SellerAuthContext = createContext<AuthContextType | null>(null);

export function SellerAuthProvider({ children }: { children: ReactNode }) {
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/seller/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setSeller(data?.seller ?? null))
      .catch(() => setSeller(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await fetch("/api/seller/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Login failed");
    setSeller(data.seller);
  };

  const register = async (payload: { name: string; email: string; password: string; store_name: string; phone?: string }) => {
    const res = await fetch("/api/seller/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Registration failed");
    setSeller(data.seller);
  };

  const logout = async () => {
    await fetch("/api/seller/logout", { method: "POST", credentials: "include" });
    setSeller(null);
  };

  return (
    <SellerAuthContext.Provider value={{ seller, loading, login, register, logout }}>
      {children}
    </SellerAuthContext.Provider>
  );
}

export function useSellerAuth() {
  const ctx = useContext(SellerAuthContext);
  if (!ctx) throw new Error("useSellerAuth must be used within SellerAuthProvider");
  return ctx;
}
