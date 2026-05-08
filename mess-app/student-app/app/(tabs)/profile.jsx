import { useEffect, useState } from "react";
import { View, Text, Button } from "react-native";
import { router } from "expo-router";
import api from "../../services/api";
import { clearToken } from "../../services/storage";

export default function Profile() {
  const [student, setStudent] = useState(null);

  useEffect(() => {
    api.get("/student/me")
      .then(setStudent)
      .catch((err) => {
        if (err.message === "Unauthorized") router.replace("/(auth)/login");
      });
  }, []);

  const logout = async () => {
    await clearToken();
    router.replace("/(auth)/login");
  };

  if (!student) return <View style={{ padding: 16 }}><Text>Loading profile...</Text></View>;

  return (
    <View style={{ padding: 16, gap: 8 }}>
      <Text style={{ fontSize: 22, fontWeight: "700" }}>Profile</Text>
      <Text>Name: {student.name}</Text>
      <Text>Roll Number: {student.rollNumber}</Text>
      <Text>Hostel: {student.hostel}</Text>
      <Text>Mess: {student.mess?.name}</Text>
      <Text>Status: {student.isFrozen ? "Frozen" : "Active"}</Text>
      <Button title="Logout" onPress={logout} color="#b91c1c" />
    </View>
  );
}
