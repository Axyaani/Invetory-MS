// src/pages/UserNew.jsx
import { useState } from "react";
import api from "../api";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";

export default function UserNew() {
  const nav = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "user",
  });

  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);

  const onChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  // Handle image file
  const handleImage = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImageFile(file);

    // Preview
    const url = URL.createObjectURL(file);
    setPreview(url);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Build FormData
      const fd = new FormData();
      fd.append("name", form.name);
      fd.append("email", form.email);
      fd.append("password", form.password);
      fd.append("role", form.role);

      if (imageFile) {
        fd.append("image", imageFile);
      }

      await api.post("/auth/register", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      toast.success("User created successfully");
      nav("/users");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create user");
    } finally {
      setLoading(false);
    }
  };

  const labelClass =
    "block text-gray-600 dark:text-slate-300";
  const inputClass =
    "mt-1 border rounded-lg px-3 py-2 w-full bg-white border-gray-200 text-slate-900 " +
    "placeholder-slate-400 " +
    "dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500";

  return (
    <div
      className="max-w-md bg-white border rounded-lg p-4
                 border-gray-200
                 dark:bg-slate-900 dark:border-slate-700"
    >
      <h1 className="text-lg font-semibold mb-3 text-slate-900 dark:text-slate-100">
        Create User
      </h1>

      <form onSubmit={onSubmit} className="space-y-3 text-sm">
        <div>
          <label className={labelClass}>Name</label>
          <input
            name="name"
            className={inputClass}
            value={form.name}
            onChange={onChange}
            required
          />
        </div>

        <div>
          <label className={labelClass}>Email</label>
          <input
            type="email"
            name="email"
            className={inputClass}
            value={form.email}
            onChange={onChange}
            required
          />
        </div>

        <div>
          <label className={labelClass}>Password</label>
          <input
            type="password"
            name="password"
            className={inputClass}
            value={form.password}
            onChange={onChange}
            required
          />
        </div>

        <div>
          <label className={labelClass}>Role</label>
          <select
            name="role"
            className={inputClass}
            value={form.role}
            onChange={onChange}
          >
            <option value="user">User / Cashier</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        {/* Image Upload */}
        <div>
          <label className={labelClass}>Profile Image</label>
          <input
            type="file"
            accept="image/*"
            className={inputClass}
            onChange={handleImage}
          />

          {preview && (
            <img
              src={preview}
              alt="preview"
              className="w-20 h-20 mt-2 rounded-full object-cover border
                         border-gray-200
                         dark:border-slate-600"
            />
          )}
        </div>

        <button
          disabled={loading}
          className="mt-2 bg-black text-white px-4 py-2 rounded-lg disabled:opacity-60
                     dark:bg-slate-100 dark:text-slate-900"
        >
          {loading ? "Saving..." : "Create User"}
        </button>
      </form>
    </div>
  );
}
