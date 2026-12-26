import { useState, FormEvent } from "react";
import { useSellerAuth } from "../context/SellerAuthContext";

export default function Settings() {
  const { seller } = useSellerAuth();
  const [storeName, setStoreName] = useState(seller?.store_name ?? "");
  const [phone, setPhone] = useState(seller?.phone ?? "");
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const res = await fetch("/api/seller/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ store_name: storeName, phone }),
    });
    if (res.ok) setSaved(true);
  };

  return (
    <div className="max-w-lg">
      <h2 className="text-2xl font-bold mb-6">Store Settings</h2>
      <form onSubmit={handleSubmit} className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <label className="block text-xs text-slate-300 mb-1">Store Name</label>
          <input
            required
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#0F172A] border border-slate-700 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-300 mb-1">Phone</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#0F172A] border border-slate-700 text-sm"
          />
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium">
          Save Changes
        </button>
        {saved && <p className="text-xs text-emerald-400">Profile updated.</p>}
      </form>
    </div>
  );
}
