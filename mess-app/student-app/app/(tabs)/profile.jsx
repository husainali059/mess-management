import { useEffect, useState } from "react";
import { View, Text, Button } from "react-native";
import { router } from "expo-router";
import api, { errorMessage } from "../../services/api";
import { clearToken } from "../../services/storage";

export default function Profile() {
  const [student, setStudent] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/student/me")
      .then(setStudent)
      .catch((err) => {
        if (err.status === 401) {
          router.replace("/(auth)/login");
          return;
        }
        setError(errorMessage(err, "Failed to load your profile."));
      });
  }, []);

  const logout = async () => {
    await clearToken();
    router.replace("/(auth)/login");
  };

  if (error) return (
    <View style={{ padding: 16, gap: 8 }}>
      <Text style={{ color: "red" }}>{error}</Text>
      <Button title="Logout" onPress={logout} color="#b91c1c" />
    </View>
  );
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
