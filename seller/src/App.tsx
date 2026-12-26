import { useState } from "react";
import { SellerAuthProvider, useSellerAuth } from "./context/SellerAuthContext";
import Layout, { Tab } from "./components/Layout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Orders from "./pages/Orders";
import Settings from "./pages/Settings";

function SellerPortal() {
  const { seller, loading } = useSellerAuth();
  const [authView, setAuthView] = useState<"login" | "register">("login");
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0F172A] text-slate-400 text-sm">
        Loading Seller Portal...
      </div>
    );
  }

  if (!seller) {
    return authView === "login" ? (
      <Login onSwitch={() => setAuthView("register")} />
    ) : (
      <Register onSwitch={() => setAuthView("login")} />
    );
  }

  return (
    <Layout activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === "dashboard" && <Dashboard />}
      {activeTab === "products" && <Products />}
      {activeTab === "orders" && <Orders />}
      {activeTab === "settings" && <Settings />}
    </Layout>
  );
}

export default function App() {
  return (
    <SellerAuthProvider>
      <SellerPortal />
    </SellerAuthProvider>
  );
}
