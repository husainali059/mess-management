import { useEffect, useState } from "react";
import api, { errorMessage } from "../services/api";
import StaffLayout from "../components/StaffLayout";

function badgeClass(status) {
  if (status === "collected") return "badge success";
  if (status === "opened") return "badge warning";
  if (status === "wasted") return "badge danger";
  return "badge";
}

export default function StudentList(){
  const [sessionId,setSessionId]=useState("");
  const [rows,setRows]=useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(()=>{
    (async()=>{
      setLoading(true);
      setError("");
      try {
        const s=await api.get('/staff/sessions/current');
        setSessionId(s.data?.id||'');
        if(s.data?.id){
          const r=await api.get(`/staff/sessions/${s.data.id}/list`);
          setRows(r.data);
        } else {
          setRows([]);
        }
      } catch (err) {
        setRows([]);
        setError(errorMessage(err, "Failed to load the ticked students."));
      } finally {
        setLoading(false);
      }
    })();
  },[]);

  return <StaffLayout title="Ticked Students">
    <p className="muted">Session ID: {sessionId || "No active session"}</p>
    {loading ? <p>Loading students...</p> : null}
    {error ? <p className="error-text">{error}</p> : null}
    {!loading && !error && !rows.length ? <p>No students have opened this meal yet.</p> : null}
    {!!rows.length ? <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Roll Number</th>
            <th>Hostel</th>
            <th>Meal</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{row.student.name}</td>
              <td>{row.student.rollNumber}</td>
              <td>{row.student.hostel}</td>
              <td>{row.session.mealType}</td>
              <td><span className={badgeClass(row.status)}>{row.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div> : null}
  </StaffLayout>;
}
