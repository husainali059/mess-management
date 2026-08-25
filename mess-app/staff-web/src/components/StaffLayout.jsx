import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api, { errorMessage } from "../services/api";

const links = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/scanner", label: "Scanner" },
  { to: "/on-the-spot", label: "On-the-spot Meal" },
  { to: "/students", label: "Students" },
];

export default function StaffLayout({ title, children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [messName, setMessName] = useState("");
  const [messId, setMessId] = useState("");
  const [allMesses, setAllMesses] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/staff/me").then((res) => {
      setMessName(res.data.mess?.name || "");
      setMessId(res.data.messId || "");
    }).catch((err) => {
      if (err.response?.status === 401) {
        localStorage.removeItem("staff_token");
        navigate("/login");
        return;
      }
      setError(errorMessage(err, "Failed to load your staff profile."));
    });

    api.get("/staff/messes").then((res) => {
      setAllMesses(res.data);
    }).catch((err) => {
      setError(errorMessage(err, "Failed to load the mess list."));
    });
  }, [navigate]);

  const switchMess = async (id) => {
    try {
      const { data } = await api.post("/staff/switch-mess", { messId: id });
      localStorage.setItem("staff_token", data.token);
      window.location.reload();
    } catch (err) {
      setError(errorMessage(err, "Failed to switch mess."));
    }
  };

  const logout = () => {
    localStorage.removeItem("staff_token");
    navigate("/login");
  };

  return (
    <div className="page-shell">
      <header className="topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
          <h1>{title}</h1>
          <select 
            value={messId} 
            onChange={(e) => switchMess(e.target.value)}
            className="badge warning"
            style={{ border: "none", cursor: "pointer", fontWeight: "bold" }}
          >
            {allMesses.map(m => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
        <button className="btn btn-danger" onClick={logout}>Logout</button>
      </header>
      <nav className="nav-row">
        {links.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            className={`nav-link ${location.pathname === link.to ? "active" : ""}`}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <main className="card">
        {error ? <p className="error-text">{error}</p> : null}
        {children}
      </main>
    </div>
  );
}
