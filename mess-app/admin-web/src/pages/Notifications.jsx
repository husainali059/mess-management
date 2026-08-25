import { useState } from "react";
import api, { errorMessage } from "../services/api";
import AdminLayout from "../components/AdminLayout";

export default function Notifications() {
  const [studentIds, setStudentIds] = useState("");
  const [title, setTitle] = useState("Mess Update");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const send = async (e) => {
    e.preventDefault();
    setSending(true);
    setMessage("");
    setError("");
    try {
      const ids = studentIds
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
      const { data } = await api.post("/admin/notify", { studentIds: ids, title, body });
      setMessage(`Notification queued for ${data.sent} students.`);
      setBody("");
    } catch (err) {
      setError(errorMessage(err, "Failed to send the notification."));
    } finally {
      setSending(false);
    }
  };

  return (
    <AdminLayout title="Push Notifications">
      <form className="grid-form" onSubmit={send}>
        <label>Student IDs (comma separated)</label>
        <textarea value={studentIds} onChange={(e) => setStudentIds(e.target.value)} placeholder="Leave empty if you want specific IDs only via backend logic" />
        <label>Title</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        <label>Message</label>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} required />
        <button className="btn" disabled={sending}>{sending ? "Sending..." : "Send Notification"}</button>
      </form>
      {error ? <p className="error-text">{error}</p> : null}
      {message ? <p>{message}</p> : null}
    </AdminLayout>
  );
}
