// src/pages/Login.jsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faRightToBracket,
  faEnvelope,
  faLock,
  faEye,
  faEyeSlash,
} from "@fortawesome/free-solid-svg-icons";
import api from "../api";
import { toast } from "react-hot-toast";

export default function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post("/auth/login", { email, password });
      const { token, user } = res.data;

      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
      api.defaults.headers.common.Authorization = `Bearer ${token}`;

      toast.success("Logged in");
      nav("/dashboard");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen relative flex items-center justify-center px-4"
      style={{
        backgroundImage:
          "url('https://images.pexels.com/photos/4489734/pexels-photo-4489734.jpeg?auto=compress&cs=tinysrgb&w=1600')",
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {/* Dark overlay */}
      <div className="absolute inset-0 bg-slate-950/70" />

      {/* Login card */}
      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-md bg-slate-900/95 border border-slate-800 backdrop-blur-xl 
                   rounded-3xl p-8 shadow-2xl shadow-black/70"
      >
        {/* Top gradient line */}
        <div className="pointer-events-none absolute inset-x-6 top-0 h-[2px] 
                        bg-gradient-to-r from-sky-500 via-sky-300 to-sky-500 opacity-80" />

        {/* Icon + Title */}
        <div className="mb-8 flex items-center justify-center gap-3 text-slate-50">
          <div className="h-10 w-10 flex items-center justify-center rounded-full bg-slate-800 border border-slate-700">
            <FontAwesomeIcon icon={faRightToBracket} />
          </div>
          <h2 className="text-xl font-semibold">Sign in</h2>
        </div>

        {/* Email */}
        <label className="block mb-5">
          <span className="text-xs uppercase text-slate-300 font-semibold">
            Email Address
          </span>
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-900/70 px-3 
                          focus-within:border-sky-400 focus-within:ring-1 focus-within:ring-sky-400/70 transition">
            <FontAwesomeIcon icon={faEnvelope} className="text-slate-400 text-sm" />
            <input
              type="email"
              className="w-full py-2.5 bg-transparent outline-none text-sm text-slate-50 placeholder:text-slate-500"
              placeholder="Enter your Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </label>

        {/* Password */}
        <label className="block mb-8">
          <span className="text-xs uppercase text-slate-300 font-semibold">
            Password
          </span>
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-900/70 px-3 relative
                          focus-within:border-sky-400 focus-within:ring-1 focus-within:ring-sky-400/70 transition">
            <FontAwesomeIcon icon={faLock} className="text-slate-400 text-sm" />
            <input
              type={showPassword ? "text" : "password"}
              className="w-full py-2.5 bg-transparent outline-none text-sm text-slate-50 placeholder:text-slate-500"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 text-slate-400 hover:text-slate-200"
            >
              <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
            </button>
          </div>
        </label>

        {/* Login button */}
        <button
          disabled={loading}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-semibold
                     shadow-lg shadow-blue-900/60 hover:from-sky-400 hover:to-blue-500 transition disabled:opacity-70"
        >
          {loading ? "Signing in..." : "Login"}
        </button>
      </form>
    </div>
  );
}
