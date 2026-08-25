import { useEffect, useState } from "react";
import api, { errorMessage } from "../services/api";
import AdminLayout from "../components/AdminLayout";

const defaultForm = {
  rollNumber: "",
  name: "",
  hostel: "A",
  messId: "",
  password: "student123",
};

export default function Students() {
  const [rows, setRows] = useState([]);
  const [messes, setMesses] = useState([]);
  const [form, setForm] = useState(defaultForm);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    let studentsRes;
    let menuRes;
    try {
      [studentsRes, menuRes] = await Promise.all([api.get("/admin/students"), api.get("/admin/menu")]);
    } catch (err) {
      setError(errorMessage(err, "Failed to load students."));
      setLoading(false);
      return;
    }
    setRows(studentsRes.data);
    const messMap = new Map(menuRes.data.filter((x) => x.messId).map((x) => [x.messId, x.messId]));
    const uniqueMesses = studentsRes.data
      .map((s) => s.mess)
      .filter(Boolean)
      .reduce((acc, mess) => {
        if (!acc.find((m) => m.id === mess.id)) acc.push(mess);
        return acc;
      }, []);
    const inferred = [...uniqueMesses];
    for (const messId of messMap.keys()) {
      if (!inferred.find((m) => m.id === messId)) inferred.push({ id: messId, name: `Mess ${messId.slice(0, 4)}` });
    }
    setMesses(inferred);
    if (!form.messId && inferred[0]) setForm((f) => ({ ...f, messId: inferred[0].id }));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const freezeToggle = async (student) => {
    setError("");
    try {
      if (student.isFrozen) await api.post(`/admin/students/${student.id}/unfreeze`, {});
      else await api.post(`/admin/students/${student.id}/freeze`, { reason: "manual_action" });
    } catch (err) {
      setError(errorMessage(err, `Failed to update ${student.rollNumber}.`));
      return;
    }
    load();
  };

  const addStudent = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/admin/students", form);
    } catch (err) {
      setError(errorMessage(err, "Failed to create the student."));
      return;
    }
    setForm(defaultForm);
    load();
  };

  return (
    <AdminLayout title="Students Management">
      <form className="grid-form" onSubmit={addStudent}>
        <h3>Add Student</h3>
        <input placeholder="Roll Number" value={form.rollNumber} onChange={(e) => setForm({ ...form, rollNumber: e.target.value })} required />
        <input placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <select value={form.hostel} onChange={(e) => setForm({ ...form, hostel: e.target.value })}>
          {["A", "B", "C", "D", "E", "H", "J"].map((h) => <option key={h} value={h}>{h}</option>)}
        </select>
        <select value={form.messId} onChange={(e) => setForm({ ...form, messId: e.target.value })} required>
          {messes.map((mess) => <option key={mess.id} value={mess.id}>{mess.name}</option>)}
        </select>
        <input placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        <button className="btn">Create</button>
      </form>

      {error ? <p className="error-text">{error}</p> : null}
      {loading ? <p>Loading students...</p> : null}
      {!!rows.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Roll</th>
                <th>Name</th>
                <th>Hostel</th>
                <th>Mess</th>
                <th>Account</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((student) => (
                <tr key={student.id}>
                  <td>{student.rollNumber}</td>
                  <td>{student.name}</td>
                  <td>{student.hostel}</td>
                  <td>{student.mess?.name || "Unknown"}</td>
                  <td>
                    <span className={student.isFrozen ? "badge danger" : "badge success"}>
                      {student.isFrozen ? "Frozen" : "Active"}
                    </span>
                  </td>
                  <td>
                    <button className={`btn ${student.isFrozen ? "" : "btn-danger"}`} onClick={() => freezeToggle(student)}>
                      {student.isFrozen ? "Unfreeze" : "Freeze"}
                    </button>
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