import { Link, useLocation, useNavigate } from "react-router-dom";

const links = [
  { to: "/dashboard", label: "Overview" },
  { to: "/students", label: "Students" },
  { to: "/bills", label: "Bills" },
  { to: "/menu", label: "Menu" },
  { to: "/reports", label: "Reports" },
  { to: "/notifications", label: "Notifications" },
];

export default function AdminLayout({ title, children }) {
  const location = useLocation();
  const navigate = useNavigate();

  const logout = () => {
    localStorage.removeItem("admin_token");
    navigate("/login");
  };

  return (
    <div className="page-shell">
      <header className="topbar">
        <h1>{title}</h1>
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
      <main className="card">{children}</main>
    </div>
  );
}
