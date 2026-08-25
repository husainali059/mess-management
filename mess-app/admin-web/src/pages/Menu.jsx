import { useEffect, useState } from "react";
import api, { errorMessage } from "../services/api";
import AdminLayout from "../components/AdminLayout";

export default function Menu() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newItem, setNewItem] = useState({ name: "", mealType: "breakfast", dayType: "both", price: "" });
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/menu");
      setRows(response.data);
    } catch (err) {
      setError(errorMessage(err, "Failed to load the menu."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const createItem = async (e) => {
    e.preventDefault();
    if (!newItem.name || !newItem.price) return;
    setError("");
    try {
      await api.post("/admin/menu", { ...newItem, price: Number(newItem.price) });
    } catch (err) {
      setError(errorMessage(err, "Failed to create the menu item."));
      return;
    }
    setNewItem({ name: "", mealType: "breakfast", dayType: "both", price: "" });
    load();
  };

  const updateItem = async (id, currentName, currentPrice) => {
    const nextName = window.prompt("New name", currentName);
    if (nextName === null) return;
    const nextPrice = window.prompt("New price", String(currentPrice));
    if (nextPrice === null) return;

    setError("");
    try {
      await api.put(`/admin/menu/${id}`, { name: nextName, price: Number(nextPrice) });
    } catch (err) {
      setError(errorMessage(err, "Failed to update the menu item."));
      return;
    }
    load();
  };

  const deleteItem = async (id) => {
    if (!window.confirm("Are you sure you want to delete this item?")) return;
    setError("");
    try {
      await api.delete(`/admin/menu/${id}`);
    } catch (err) {
      setError(errorMessage(err, "Failed to delete the menu item."));
      return;
    }
    load();
  };

  return (
    <AdminLayout title="Menu Management">
      <form className="grid-form" onSubmit={createItem} style={{ marginBottom: 30 }}>
        <h3>Add New Item</h3>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input placeholder="Item Name" value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} required style={{ flex: 2 }} />
          <select value={newItem.mealType} onChange={(e) => setNewItem({ ...newItem, mealType: e.target.value })} style={{ flex: 1 }}>
            <option value="breakfast">Breakfast</option>
            <option value="lunch">Lunch</option>
            <option value="dinner">Dinner</option>
          </select>

          <input type="number" placeholder="Price" value={newItem.price} onChange={(e) => setNewItem({ ...newItem, price: e.target.value })} required style={{ flex: 1 }} />
          <button className="btn" type="submit">Create</button>
        </div>
      </form>

      {error ? <p className="error-text">{error}</p> : null}
      {loading ? <p>Loading menu...</p> : null}
      {!!rows.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Meal</th>
                <th>Day</th>
                <th>Price</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.mealType}</td>
                  <td style={{ textTransform: "capitalize" }}>{item.dayType}</td>
                  <td>Rs. {item.price}</td>
                  <td>
                    <div className="actions-inline">
                      <button className="btn btn-secondary" onClick={() => updateItem(item.id, item.name, item.price)}>Edit</button>
                      <button className="btn btn-danger" onClick={() => deleteItem(item.id)}>Delete</button>
                    </div>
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