import { useState } from "react";
import api, { errorMessage } from "../services/api";
import AdminLayout from "../components/AdminLayout";

export default function Reports() {
  const [month, setMonth] = useState("2026-04");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const base = import.meta.env.VITE_API_URL || "http://localhost:4000";

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get(`/admin/reports/monthly?month=${month}`);
      setRows(response.data);
    } catch (err) {
      setRows([]);
      setError(errorMessage(err, "Failed to load the report."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminLayout title="Monthly Reports">
      <div className="actions-inline">
        <input value={month} onChange={(e) => setMonth(e.target.value)} placeholder="YYYY-MM" />
        <button className="btn" onClick={load} disabled={loading}>{loading ? "Loading..." : "Load Report"}</button>
        <a className="nav-link" href={`${base}/admin/reports/export?month=${month}&format=csv`} target="_blank" rel="noreferrer">Export CSV</a>
        <a className="nav-link" href={`${base}/admin/reports/export?month=${month}&format=pdf`} target="_blank" rel="noreferrer">Export PDF</a>
      </div>
      {error ? <p className="error-text">{error}</p> : null}
      {!error && !rows.length ? <p className="muted">No report rows loaded yet.</p> : null}
      {!!rows.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Student</th><th>Total</th><th>Items</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((bill) => (
                <tr key={bill.id}>
                  <td>{bill.student.name}</td>
                  <td>Rs. {bill.totalAmount}</td>
                  <td>{bill.billItems.length}</td>
                  <td>{bill.isPaid ? "Paid" : "Unpaid"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </AdminLayout>
  );
}