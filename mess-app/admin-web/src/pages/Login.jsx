import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { errorMessage } from "../services/api";

export default function Login() {
  const [name, setName] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const nav = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/auth/admin/login", { name, password });
      localStorage.setItem("admin_token", data.token);
      nav("/dashboard");
    } catch (err) {
      setError(err.response?.status === 401 ? "Invalid admin credentials." : errorMessage(err, "Login failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="centered-page">
      <form className="card auth-card" onSubmit={onSubmit}>
        <h2>Admin Login</h2>
        <label>Username</label>
        <input value={name} onChange={(e) => setName(e.target.value)} />
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error ? <p className="error-text">{error}</p> : null}
        <button className="btn" disabled={loading}>{loading ? "Signing in..." : "Login"}</button>
      </form>
    </div>
  );
}
