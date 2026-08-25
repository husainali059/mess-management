import { useEffect, useState } from "react";
import api, { errorMessage } from "../services/api";
import AdminLayout from "../components/AdminLayout";

export default function Bills() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/bills");
      setRows(response.data);
    } catch (err) {
      setError(errorMessage(err, "Failed to load bills."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const markPaid = async (id) => {
    setError("");
    try {
      await api.put(`/admin/bills/${id}/mark-paid`);
    } catch (err) {
      setError(errorMessage(err, "Failed to mark the bill as paid."));
      return;
    }
    load();
  };

  return (
    <AdminLayout title="Bills Management">
      {error ? <p className="error-text">{error}</p> : null}
      {loading ? <p>Loading bills...</p> : null}
      {!loading && !error && !rows.length ? <p>No bill records yet.</p> : null}
      {!!rows.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Month</th>
                <th>Total</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((bill) => (
                <tr key={bill.id}>
                  <td>{bill.student.name}</td>
                  <td>{new Date(bill.month).toLocaleDateString()}</td>
                  <td>Rs. {bill.totalAmount}</td>
                  <td><span className={bill.isPaid ? "badge success" : "badge danger"}>{bill.isPaid ? "Paid" : "Unpaid"}</span></td>
                  <td>
                    {!bill.isPaid ? <button className="btn" onClick={() => markPaid(bill.id)}>Mark Paid</button> : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </AdminLayout>
  );
}