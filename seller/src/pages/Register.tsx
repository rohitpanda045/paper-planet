import { useState, FormEvent } from "react";
import { Cpu } from "lucide-react";
import { useSellerAuth } from "../context/SellerAuthContext";

export default function Register({ onSwitch }: { onSwitch: () => void }) {
  const { register } = useSellerAuth();
  const [form, setForm] = useState({ name: "", store_name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await register(form);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0F172A] p-4">
      <div className="w-full max-w-md bg-[#1E293B] border border-slate-800 rounded-xl p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 bg-blue-600 rounded-lg">
            <Cpu className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Register as Seller</h1>
            <p className="text-xs text-slate-400">Start selling electronics, IoT & projects</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {[
            { key: "name", label: "Full Name", type: "text", required: true },
            { key: "store_name", label: "Store Name", type: "text", required: true },
            { key: "email", label: "Email", type: "email", required: true },
            { key: "phone", label: "Phone", type: "tel", required: false },
            { key: "password", label: "Password", type: "password", required: true },
          ].map(({ key, label, type, required }) => (
            <div key={key}>
              <label className="block text-xs font-medium text-slate-300 mb-1">{label}</label>
              <input
                type={type}
                required={required}
                value={(form as any)[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0F172A] border border-slate-700 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>
          ))}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 font-medium text-sm transition disabled:opacity-50"
          >
            {submitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          Already registered?{" "}
          <button onClick={onSwitch} className="text-blue-400 hover:underline font-medium">
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
}
