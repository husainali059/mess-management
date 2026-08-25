import { useState } from "react";
import { View, Text, TextInput, Button } from "react-native";
import { router } from "expo-router";
import api, { errorMessage } from "../../services/api";
import { setToken } from "../../services/storage";

export default function Login(){
  const [rollNumber,setRollNumber]=useState("22F-100");
  const [password,setPassword]=useState("student123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onLogin = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.post("/auth/student/login", { rollNumber, password });
      await setToken(response.token);
      router.replace("/(tabs)");
    } catch (err) {
      setError(err.status === 401 ? "Invalid roll number or password." : errorMessage(err, "Login failed."));
    } finally {
      setLoading(false);
    }
  };

  return <View style={{padding:20, gap:10}}>
    <Text style={{fontSize:24, fontWeight:"700"}}>Student Login</Text>
    <TextInput placeholder="Roll number" value={rollNumber} onChangeText={setRollNumber} style={{borderWidth:1,padding:8,borderRadius:8}}/>
    <TextInput placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} style={{borderWidth:1,padding:8,borderRadius:8}}/>
    {error ? <Text style={{color:"red"}}>{error}</Text> : null}
    <Button title={loading ? "Signing in..." : "Login"} onPress={onLogin} disabled={loading}/>
  </View>;
}
