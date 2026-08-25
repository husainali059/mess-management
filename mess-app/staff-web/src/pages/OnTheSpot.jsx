import { useEffect, useState } from "react";
import api, { errorMessage } from "../services/api";
import StaffLayout from "../components/StaffLayout";

export default function OnTheSpot() {
  const [rollNumber, setRollNumber] = useState("");
  const [student, setStudent] = useState(null);
  const [sessionId, setSessionId] = useState("");
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [breakfastMenu, setBreakfastMenu] = useState([]);
  const [selectedItems, setSelectedItems] = useState({});

  useEffect(() => {
    api.get("/staff/sessions/current").then((res) => {
      if (res.data?.id) {
        setSessionId(res.data.id);
        setSession(res.data);
        if (res.data.mealType === "breakfast") {
          return fetchBreakfastMenu();
        }
      }
    }).catch((err) => {
      setError(errorMessage(err, "Failed to load the current session."));
    });
  }, []);

  const fetchBreakfastMenu = async () => {
    try {
      // Assuming staff can access the menu
      const res = await api.get("/student/breakfast/menu");
      setBreakfastMenu(res.data);
    } catch (err) {
      setBreakfastMenu([]);
      setError(errorMessage(err, "Failed to load the breakfast menu."));
    }
  };

  const handleSearch = async () => {
    if (!rollNumber) return;
    setLoading(true);
    setError("");
    setStudent(null);
    setSuccess("");
    try {
      const res = await api.get(`/staff/students/search/${rollNumber}`);
      setStudent(res.data);
    } catch (err) {
      setError(err.response ? err.response.data?.message || "Student not found" : errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleOpenMeal = async () => {
    if (!student || !sessionId) return;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const payload = {
        studentId: student.id,
        sessionId,
      };

      if (session?.mealType === "breakfast") {
        const items = Object.entries(selectedItems)
          .filter(([_, qty]) => qty > 0)
          .map(([id, quantity]) => ({ id, quantity }));
        if (!items.length) {
          setError("Please select at least one breakfast item");
          setLoading(false);
          return;
        }
        payload.breakfastItems = items;
      }

      await api.post("/staff/on-the-spot", payload);
      setSuccess("Meal opened and collected successfully!");
      setStudent(null);
      setRollNumber("");
      setSelectedItems({});
    } catch (err) {
      setError(err.response ? err.response.data?.message || "Failed to open meal" : errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const updateItemQty = (id, delta) => {
    setSelectedItems((prev) => ({
      ...prev,
      [id]: Math.max(0, (prev[id] || 0) + delta),
    }));
  };

  return (
    <StaffLayout title="On-the-spot Meal">
      <div style={{ maxWidth: 500, margin: "0 auto" }}>
        <div className="search-box" style={{ display: "flex", gap: 10, marginBottom: 20 }}>
          <input
            style={{ flex: 1 }}
            placeholder="Enter Mess Number / Roll Number"
            value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          />
          <button className="btn" onClick={handleSearch} disabled={loading}>
            {loading ? "Searching..." : "Search"}
          </button>
        </div>

        {error && <div className="badge danger" style={{ width: "100%", marginBottom: 10, padding: 10 }}>{error}</div>}
        {success && <div className="badge success" style={{ width: "100%", marginBottom: 10, padding: 10 }}>{success}</div>}

        {student && (
          <div className="student-info-card" style={{ padding: 20, border: "1px solid #ddd", borderRadius: 12, background: "#f9f9f9" }}>
            <h3 style={{ marginTop: 0 }}>{student.name}</h3>
            <p><strong>Roll Number:</strong> {student.rollNumber}</p>
            <p><strong>Mess:</strong> {student.mess.name}</p>
            <p><strong>Hostel:</strong> {student.hostel}</p>

            {session?.mealType === "breakfast" && breakfastMenu.length > 0 && (
              <div style={{ marginTop: 20 }}>
                <h4>Select Breakfast Items:</h4>
                {breakfastMenu.map((item) => (
                  <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <span>{item.name} (Rs. {item.price})</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <button className="btn btn-secondary" style={{ padding: "2px 8px" }} onClick={() => updateItemQty(item.id, -1)}>-</button>
                      <span>{selectedItems[item.id] || 0}</span>
                      <button className="btn btn-secondary" style={{ padding: "2px 8px" }} onClick={() => updateItemQty(item.id, 1)}>+</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              className="btn"
              style={{ width: "100%", marginTop: 20, background: "#2563eb", color: "white" }}
              onClick={handleOpenMeal}
              disabled={loading}
            >
              {loading ? "Processing..." : "Open & Collect Meal"}
            </button>
          </div>
        )}

        {!student && !loading && !success && !error && (
          <div style={{ textAlign: "center", marginTop: 40, color: "#666" }}>
            <p>Enter a student's mess number to search and open their meal.</p>
          </div>
        )}
      </div>
    </StaffLayout>
  );
}
