import { useEffect, useState, FormEvent } from "react";
import { Plus, Trash2, Edit2, X } from "lucide-react";

interface Product {
  id: number;
  title: string;
  category: "Electronics" | "IoT" | "Hardware Project" | "Software Project" | "Stationery";
  price: number;
  stock: number;
  description: string;
  image_url?: string;
}

const CATEGORIES: Product["category"][] = [
  "Electronics",
  "IoT",
  "Hardware Project",
  "Software Project",
  "Stationery",
];

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    title: "",
    category: "IoT" as Product["category"],
    price: "",
    stock: "",
    description: "",
  });
  const [imageFile, setImageFile] = useState<File | null>(null);

  const loadProducts = () => {
    fetch("/api/seller/products", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setProducts(Array.isArray(data) ? data : data.products ?? []))
      .catch(() => {});
  };

  useEffect(loadProducts, []);

  const openAdd = () => {
    setEditingId(null);
    setForm({ title: "", category: "IoT", price: "", stock: "", description: "" });
    setImageFile(null);
    setShowModal(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setForm({
      title: p.title,
      category: p.category,
      price: String(p.price),
      stock: String(p.stock),
      description: p.description,
    });
    setImageFile(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("title", form.title);
    fd.append("category", form.category);
    fd.append("price", form.price);
    fd.append("stock", form.stock);
    fd.append("description", form.description);
    if (imageFile) fd.append("image", imageFile);

    const url = editingId ? `/api/seller/products/${editingId}` : "/api/seller/products";
    const method = editingId ? "PUT" : "POST";

    const res = await fetch(url, { method, body: fd, credentials: "include" });
    if (res.ok) {
      setShowModal(false);
      loadProducts();
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this item?")) return;
    const res = await fetch(`/api/seller/products/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok) loadProducts();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Products & Projects</h2>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium transition"
        >
          <Plus className="w-4 h-4" /> Add Listing
        </button>
      </div>

      <div className="bg-[#1E293B] border border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-900/60 text-slate-400 text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {products.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                  No products listed yet.
                </td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-medium flex items-center gap-3">
                    {p.image_url && (
                      <img src={p.image_url} alt={p.title} className="w-10 h-10 rounded object-cover bg-slate-900" />
                    )}
                    {p.title}
                  </td>
                  <td className="px-4 py-3 text-slate-300">{p.category}</td>
                  <td className="px-4 py-3">₹{p.price}</td>
                  <td className="px-4 py-3">{p.stock}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button onClick={() => openEdit(p)} className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-blue-400">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(p.id)} className="p-1.5 rounded bg-slate-800 hover:bg-red-600/20 text-red-400">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-lg bg-[#1E293B] border border-slate-700 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">{editingId ? "Edit Listing" : "Add New Listing"}</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Title</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0F172A] border border-slate-700 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as Product["category"] })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0F172A] border border-slate-700 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Price (₹)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0F172A] border border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Stock</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0F172A] border border-slate-700 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0F172A] border border-slate-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-lg bg-slate-800 text-sm">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
