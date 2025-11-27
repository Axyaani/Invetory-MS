// src/pages/ProductEdit.jsx
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ProductForm from "../components/ProductForm";
import api from "../api";
import { toast } from "react-hot-toast";

export default function ProductEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [initial, setInitial] = useState(null);

  useEffect(() => {
    const run = async () => {
      try {
        const res = await api.get(`/products/${id}`);
        setInitial(res.data);
      } catch (e) {
        console.error("Load product error:", e?.response || e);
        toast.error(e?.response?.data?.message || "Failed to load product");
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [id]);

  const submit = async (fd) => {
    try {
      setSaving(true);
      await api.put(`/products/${id}`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Product updated");
      nav("/products");
    } catch (e) {
      console.error("Update product error:", e?.response || e);
      toast.error(e?.response?.data?.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const onCancel = () => nav("/products");

  if (loading) {
    return (
      <div className="text-sm text-gray-600 dark:text-slate-300">
        Loading...
      </div>
    );
  }

  if (!initial) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-xl p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-200">
            Edit Product
          </h1>
          <p className="text-sm text-gray-500 dark:text-slate-400">
            Product not found or failed to load.
          </p>

          <button
            onClick={() => nav("/products")}
            className="mt-4 px-4 py-2 rounded-md border border-gray-300 dark:border-slate-600
                       bg-white hover:bg-gray-50 text-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            Back to Products
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Page header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Edit Product
          </h1>
          <p className="text-sm text-gray-500 dark:text-slate-400">
            Update product details, selling price, cost price and stock quantity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => nav("/products")}
          className="px-4 py-2 rounded-md border border-gray-300 dark:border-slate-600
                     bg-white hover:bg-gray-50 text-slate-700
                     dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          Back
        </button>
      </div>

      {/* Form card */}
      <div className="bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-xl p-6 shadow-sm">
        <ProductForm
          initial={initial}
          onSubmit={submit}
          submitting={saving}
          onCancel={onCancel}
        />
      </div>
    </div>
  );
}
