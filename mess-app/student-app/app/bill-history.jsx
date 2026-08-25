import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import api, { errorMessage } from "../services/api";

export default function BillHistory() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/student/bill/history")
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Failed to load your bill history.")));
  }, []);

  return (
    <ScrollView style={{ padding: 16 }}>
      <Text style={{ fontSize: 22, fontWeight: "700", marginBottom: 12 }}>Bill History</Text>
      {error ? <Text style={{ color: "red" }}>{error}</Text> : null}
      {!error && !rows.length ? <Text>No previous bills found.</Text> : null}
      {rows.map((bill) => (
        <View key={bill.id} style={{ borderWidth: 1, borderColor: "#ddd", borderRadius: 10, padding: 12, marginBottom: 10 }}>
          <Text style={{ fontWeight: "600" }}>Month: {new Date(bill.month).toLocaleDateString()}</Text>
          <Text>Total: Rs.{bill.totalAmount}</Text>
          <Text>Status: {bill.isPaid ? "Paid" : "Unpaid"}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
