import { useEffect, useState } from "react";
import api, { errorMessage } from "../services/api";
import AdminLayout from "../components/AdminLayout";

export default function Dashboard(){
  const [stats,setStats]=useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(()=>{
    (async()=>{
      let bills;
      let students;
      try {
        const [billsResponse, studentsResponse] = await Promise.all([
          api.get("/admin/bills"),
          api.get("/admin/students"),
        ]);
        bills = billsResponse.data;
        students = studentsResponse.data;
      } catch (err) {
        setError(errorMessage(err, "Failed to load dashboard stats."));
        setLoading(false);
        return;
      }
      
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth();
      
      const currentMonthBills = bills.filter(b => {
        const d = new Date(b.month);
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
      });

      setStats({
        revenue:currentMonthBills.reduce((a,b)=>a+Number(b.totalAmount),0),
        unpaid:currentMonthBills.filter((b)=>!b.isPaid).length,
        frozen:students.filter((s)=>s.isFrozen).length,
        activeStudents:students.filter((s)=>s.isActive).length,
      });
      setLoading(false);
    })();
  },[]);

  if (loading) return <AdminLayout title="Overview Dashboard"><p>Loading stats...</p></AdminLayout>;
  if (error) return <AdminLayout title="Overview Dashboard"><p className="error-text">{error}</p></AdminLayout>;
  return <AdminLayout title="Overview Dashboard">
    <div className="stats-grid">
      <div className="stat-card"><p className="muted">Revenue (Month)</p><h3>Rs. {stats.revenue || 0}</h3></div>
      <div className="stat-card"><p className="muted">Unpaid Bills</p><h3>{stats.unpaid || 0}</h3></div>
      <div className="stat-card"><p className="muted">Frozen Accounts</p><h3>{stats.frozen || 0}</h3></div>
      <div className="stat-card"><p className="muted">Active Students</p><h3>{stats.activeStudents || 0}</h3></div>
    </div>
  </AdminLayout>;
}