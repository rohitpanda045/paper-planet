import { ReactNode } from "react";
import { LayoutDashboard, Package, ShoppingCart, Settings, LogOut, Cpu } from "lucide-react";
import { useSellerAuth } from "../context/SellerAuthContext";

export type Tab = "dashboard" | "products" | "orders" | "settings";

interface LayoutProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  children: ReactNode;
}

const navItems: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "products", label: "Products & Projects", icon: Package },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "settings", label: "Store Settings", icon: Settings },
];

export default function Layout({ activeTab, onTabChange, children }: LayoutProps) {
  const { seller, logout } = useSellerAuth();

  return (
    <div className="min-h-screen flex bg-[#0F172A] text-slate-100">
      <aside className="w-64 bg-[#1E293B] border-r border-slate-800 flex flex-col">
        <div className="p-5 border-b border-slate-800 flex items-center gap-3">
          <div className="p-2 bg-blue-600 rounded-lg">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-wide">PAPER PLANET</h1>
            <p className="text-xs text-slate-400">Seller Portal</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onTabChange(id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                activeTab === id
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="mb-3">
            <p className="text-sm font-semibold truncate">{seller?.store_name}</p>
            <p className="text-xs text-slate-400 truncate">{seller?.email}</p>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-red-600/20 hover:text-red-400 text-slate-300 transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 overflow-y-auto">{children}</main>
    </div>
  );
}
