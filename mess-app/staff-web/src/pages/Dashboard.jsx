import { useEffect, useState } from "react";
import api from "../services/api";
import { loadQueue, replaceQueue } from "../services/offlineQueue";
import StaffLayout from "../components/StaffLayout";

export default function Dashboard(){
  const [session,setSession]=useState(null);
  const [headcount,setHeadcount]=useState(0);
  const [offline,setOffline]=useState(!navigator.onLine);
  const [queueCount,setQueueCount]=useState(loadQueue().length);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const goOnline = () => setOffline(false);
    const goOffline = () => setOffline(true);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const load = async () => {
    const s=await api.get('/staff/sessions/current');
    setSession(s.data);
    if(s.data?.id){
      const h=await api.get(`/staff/sessions/${s.data.id}/headcount`);
      setHeadcount(h.data.count);
    }
    setQueueCount(loadQueue().length);
  };

  useEffect(()=>{ load(); },[]);

  const syncQueue = async () => {
    const queue = loadQueue();
    if (!queue.length) return;
    setSyncing(true);
    try {
      const { data } = await api.post("/staff/sync", { scans: queue });
      replaceQueue([]);
      setQueueCount(0);
      setMessage(`Synced ${data.synced} scans. Skipped ${data.skipped}.`);
    } finally {
      setSyncing(false);
    }
  };

  if(!session) return <StaffLayout title="Staff Dashboard"><p>Loading session...</p></StaffLayout>;
  return <StaffLayout title="Staff Dashboard">
    {offline ? <div className="warning-banner">Offline mode active. Scans will queue locally.</div> : null}
    {message ? <p>{message}</p> : null}
    <div className="stats-grid">
      <div className="stat-card"><p className="muted">Mess</p><h3>{session.mess?.name || "Loading..."}</h3></div>
      <div className="stat-card"><p className="muted">Meal</p><h3>{session.mealType}</h3></div>
      <div className="stat-card"><p className="muted">Headcount</p><h3>{headcount}</h3></div>
      <div className="stat-card"><p className="muted">Session Status</p><h3>{session.isLocked ? "Locked" : "Open"}</h3></div>
    </div>
    <button className="btn" onClick={syncQueue} disabled={offline || !queueCount || syncing}>
      {syncing ? "Syncing..." : "Sync Offline Queue"}
    </button>
  </StaffLayout>;
}
