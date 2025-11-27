// src/pages/UserEdit.jsx
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";

export default function UserEdit() {
  const { id } = useParams();
  const nav = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "user",
    image: "",
    password: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get(`/auth/users/${id}`);
        const u = res.data;

        setForm({
          name: u.name || "",
          email: u.email || "",
          role: u.role || "user",
          image: u.image || "", // base64 OR existing URL
          password: "",
        });
      } catch (err) {
        toast.error("Failed to load user");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  // Handle text input
  const onChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  // 🔥 Convert uploaded file → Base64
  const handleImage = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setForm((prev) => ({ ...prev, image: reader.result })); // Base64 stored
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload = {
        name: form.name,
        email: form.email,
        role: form.role,
        image: form.image, // base64 or unchanged
      };

      if (form.password) {
        payload.password = form.password;
      }

      await api.put(`/auth/users/${id}`, payload);

      toast.success("User updated successfully");
      nav("/users");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update user");
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <div className="text-sm text-gray-500 dark:text-slate-400">
        Loading user…
      </div>
    );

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
        Edit User
      </h1>

      <form onSubmit={onSubmit} className="space-y-3 text-sm">
        {/* Name */}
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

        {/* Email */}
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

        {/* Role */}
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

          {form.image && (
            <img
              src={form.image}
              alt="preview"
              className="w-20 h-20 mt-2 rounded-full object-cover border
                         border-gray-200
                         dark:border-slate-600"
            />
          )}
        </div>

        {/* Optional new password */}
        <div>
          <label className={labelClass}>New Password (optional)</label>
          <input
            type="password"
            name="password"
            className={inputClass}
            value={form.password}
            onChange={onChange}
            placeholder="Leave blank to keep password"
          />
        </div>

        <button
          disabled={saving}
          className="mt-2 bg-black text-white px-4 py-2 rounded-lg disabled:opacity-60
                     dark:bg-slate-100 dark:text-slate-900"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </form>
    </div>
  );
}
