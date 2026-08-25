import { useEffect, useState } from "react";
import { View, Text, Button, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import api, { errorMessage } from "../services/api";

export default function Breakfast() {
  const [items, setItems] = useState([]);
  const [selections, setSelections] = useState({}); // { itemId: quantity }
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/student/breakfast/menu")
      .then((r) => setItems(r))
      .catch((err) => setError(errorMessage(err, "Failed to load the breakfast menu.")));
  }, []);

  const updateQuantity = (id, delta) => {
    setSelections((prev) => {
      const current = prev[id] || 0;
      const next = Math.max(0, current + delta);
      const newSelections = { ...prev };
      if (next === 0) delete newSelections[id];
      else newSelections[id] = next;
      return newSelections;
    });
  };

  const submit = async () => {
    setSubmitting(true);
    setError("");
    try {
      const payload = Object.entries(selections).map(([id, quantity]) => ({ id, quantity }));
      await api.post("/student/breakfast/tick", { selections: payload });
      router.back();
    } catch (err) {
      setError(errorMessage(err, "Failed to save breakfast items."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Breakfast Items</Text>
      {error ? <Text style={{ color: "red", marginBottom: 12 }}>{error}</Text> : null}
      <View style={{ gap: 12 }}>
        {items.map((i) => (
          <View key={i.id} style={styles.itemRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{i.name}</Text>
              <Text style={styles.itemPrice}>Rs. {i.price}</Text>
            </View>
            <View style={styles.quantityControls}>
              <Pressable onPress={() => updateQuantity(i.id, -1)} style={styles.qBtn}>
                <Text style={styles.qBtnText}>-</Text>
              </Pressable>
              <Text style={styles.qValue}>{selections[i.id] || 0}</Text>
              <Pressable onPress={() => updateQuantity(i.id, 1)} style={styles.qBtn}>
                <Text style={styles.qBtnText}>+</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
      <View style={{ marginTop: 20 }}>
        <Pressable
          onPress={submit}
          disabled={Object.keys(selections).length === 0 || submitting}
          style={({ pressed }) => [
            styles.submitBtn,
            Object.keys(selections).length === 0 ? styles.disabledBtn : styles.activeBtn,
            pressed && styles.pressedBtn,
          ]}
        >
          <Text style={styles.submitBtnText}>
            {submitting ? "Saving..." : "Confirm Selections (Only once)"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, flex: 1, backgroundColor: "#ffffffff" },
  title: { fontSize: 24, fontWeight: "700", marginBottom: 20 },
  submitBtn: {
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  activeBtn: {
    backgroundColor: "#2563eb",
  },
  disabledBtn: {
    backgroundColor: "#93c5fd",
  },
  pressedBtn: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  submitBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderWidth: 1,
    borderColor: "#eee",
    borderRadius: 12,
    backgroundColor: "#f9fafb",
  },
  itemName: { fontSize: 16, fontWeight: "600" },
  itemPrice: { fontSize: 14, color: "#6b7280" },
  quantityControls: { flexDirection: "row", alignItems: "center", gap: 12 },
  qBtn: {
    backgroundColor: "#e5e7eb",
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  qBtnText: { fontSize: 20, fontWeight: "700" },
  qValue: { fontSize: 18, fontWeight: "600", minWidth: 20, textAlign: "center" },
});
