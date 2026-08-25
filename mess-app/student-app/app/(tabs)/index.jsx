import { useCallback, useEffect, useState } from "react";
import { View, Text, Button, Pressable, ScrollView } from "react-native";
import { router, useFocusEffect } from "expo-router";
import api, { errorMessage } from "../../services/api";

export default function Home(){
  const [data,setData]=useState({ student: null, sessions: [] });
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");

  const load=async()=>{
    setLoading(true);
    setError("");
    try {
      const response=await api.get('/student/meals/today');
      setData(response);
    } catch (err) {
      if (err.status === 401) {
        router.replace("/(auth)/login");
        return;
      }
      setError(errorMessage(err, "Failed to load your upcoming meals."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(()=>{ load(); },[]);
  useFocusEffect(useCallback(() => { load(); }, []));

  const openMeal=async(id)=>{
    setError("");
    try {
      await api.post(`/student/meals/${id}/tick`);
    } catch (err) {
      setError(errorMessage(err, "Failed to open this meal."));
      return;
    }
    load();
  };

  const cancelMeal=async(id)=>{
    setError("");
    try {
      await api.del(`/student/meals/${id}/tick`);
    } catch (err) {
      setError(errorMessage(err, "Failed to cancel this meal."));
      return;
    }
    load();
  };

  if (loading) return <View style={{ padding: 16 }}><Text>Loading upcoming meals...</Text></View>;

  return <ScrollView contentContainerStyle={{padding:16,gap:14}}>
    <Text style={{fontSize:22,fontWeight:"700"}}>Upcoming Meals</Text>
    {error ? <Text style={{color:"red"}}>{error}</Text> : null}
    {!error && !data.sessions.length ? <Text>No upcoming meals available.</Text> : null}
    {data.student?.isFrozen ? <Text style={{color:"red"}}>Account frozen: meal opening disabled until payment is cleared.</Text> : null}
    {data.sessions.map((m)=>{
      const sessionDate = new Date(m.sessionDate);
      const isToday = sessionDate.toDateString() === new Date().toDateString();
      const dateStr = isToday ? "Today" : sessionDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

      return <View key={m.id} style={{borderWidth:1,borderColor:"#ddd",borderRadius:12,padding:12,gap:8}}>
        <View style={{flexDirection: "row", justifyContent: "space-between", alignItems: "center"}}>
          <Text style={{fontSize:18,fontWeight:"600", textTransform:"capitalize"}}>{m.mealType}</Text>
          <Text style={{fontSize:14, color: "#6b7280", fontWeight: "500"}}>{dateStr}</Text>
        </View>
        
        {m.menuItem ? (
          <View style={{flexDirection: "row", justifyContent: "space-between", alignItems: "center"}}>
            <Text style={{fontSize:16, color: "#4b5563", fontStyle: "italic"}}>Menu: {m.menuItem.name}</Text>
            <Text style={{fontSize:16, fontWeight: "600", color: "#2563eb"}}>Rs. {m.menuItem.price}</Text>
          </View>
        ) : null}
        <Text>Status: {m.status}</Text>
        <Text style={{color: m.canOpen ? "#059669" : "#9ca3af"}}>
          Deadline: {new Date(m.deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} 
          {!isToday ? ` (${sessionDate.toLocaleDateString([], { month: 'short', day: 'numeric' })})` : ""}
        </Text>
        
        {m.mealType === "breakfast" ? (
          <Pressable onPress={() => router.push("/breakfast")} style={{backgroundColor:"#111827",padding:10,borderRadius:8}}>
            <Text style={{color:"white", textAlign: "center"}}>Select Breakfast Items</Text>
          </Pressable>
        ) : null}
        
        {m.mealType !== "breakfast" && m.canOpen ? (
          <Pressable 
            onPress={()=>openMeal(m.id)} 
            style={{backgroundColor:"#2563eb",padding:10,borderRadius:8}}
          >
            <Text style={{color:"white", textAlign: "center", fontWeight: "600"}}>Open {m.mealType}</Text>
          </Pressable>
        ) : null}

        {m.mealType !== "breakfast" && m.status === "opened" && m.canOpen ? (
          <Pressable 
            onPress={()=>cancelMeal(m.id)} 
            style={{backgroundColor:"#ef4444",padding:10,borderRadius:8}}
          >
            <Text style={{color:"white", textAlign: "center", fontWeight: "600"}}>Cancel {m.mealType}</Text>
          </Pressable>
        ) : null}

        {m.mealTicks?.length ? <Text style={{fontSize: 12, color: "#6b7280"}}>Selected: {m.mealTicks.map((tick)=>tick.menuItem?.name || m.mealType).join(", ")}</Text> : null}
      </View>
    })}
    <View style={{height: 20}} />
  </ScrollView>;
}
