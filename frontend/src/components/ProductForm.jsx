import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faImage } from "@fortawesome/free-solid-svg-icons";
import { imgUrl } from "../lib/img";

export default function ProductForm({ initial = null, onSubmit, submitting }) {
  const [f, setF] = useState({
    name: "",
    price: "",
    costPrice: "",
    quantity: "",
  });
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (initial) {
      setF({
        name: initial.name ?? "",
        price: initial.price ?? "",
        costPrice: initial.costPrice ?? "",
        quantity: initial.quantity ?? "",
      });
      setPreview(initial.image ? imgUrl(initial.image) : "");
    }
  }, [initial]);

  const change = (k) => (e) =>
    setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("name", f.name);
    fd.append("price", f.price);
    fd.append("costPrice", f.costPrice || 0);
    fd.append("quantity", f.quantity || 0);
    if (imageFile) fd.append("image", imageFile);
    onSubmit(fd);
  };

  const onPick = (e) => {
    const file = e.target.files?.[0];
    setImageFile(file || null);
    if (file) setPreview(URL.createObjectURL(file));
  };

  const inputBase =
    "mt-1 w-full border rounded px-3 py-2 " +
    "text-slate-900 bg-white border-gray-300 " +
    "placeholder-slate-400 " +
    "dark:text-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:placeholder-slate-500";

  return (
    <form className="space-y-4 max-w-xl" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name">
          <input
            className={inputBase}
            value={f.name}
            onChange={change("name")}
            required
          />
        </Field>

        <Field label="Price">
          <input
            type="number"
            step="0.01"
            className={inputBase}
            value={f.price}
            onChange={change("price")}
            required
          />
        </Field>

        <Field label="Cost Price">
          <input
            type="number"
            step="0.01"
            className={inputBase}
            value={f.costPrice}
            onChange={change("costPrice")}
          />
        </Field>

        <Field label="Quantity">
          <input
            type="number"
            className={inputBase}
            value={f.quantity}
            onChange={change("quantity")}
          />
        </Field>
      </div>

      <div>
        <div className="text-sm mb-1 text-gray-700 dark:text-slate-200">
          Image
        </div>
        <div className="flex items-center gap-3">
          <label
            className="
              inline-flex items-center gap-2 px-3 py-2 border rounded cursor-pointer
              bg-white text-slate-700 border-gray-300
              hover:bg-slate-50
              dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800
            "
          >
            <FontAwesomeIcon icon={faImage} />
            <span>Choose image</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={onPick}
            />
          </label>

          {preview ? (
            <img
              src={preview}
              alt="preview"
              className="h-16 w-16 rounded object-cover border border-gray-300 dark:border-slate-600"
            />
          ) : (
            <div className="h-16 w-16 rounded bg-gray-200 dark:bg-slate-700" />
          )}
        </div>
        <div className="text-xs text-gray-500 dark:text-slate-400 mt-1">
          PNG/JPG, max recommended 3MB.
        </div>
      </div>

      <button
        disabled={submitting}
        className="
          px-4 py-2 rounded bg-black text-white text-sm
          disabled:opacity-60
          dark:bg-slate-100 dark:text-slate-900
        "
      >
        {submitting ? "Saving..." : "Save"}
      </button>
    </form>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <div className="text-sm text-gray-600 dark:text-slate-300 mb-1">
        {label}
      </div>
      {children}
    </label>
  );
}
