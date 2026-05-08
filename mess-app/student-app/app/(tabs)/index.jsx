import { useCallback, useEffect, useState } from "react";
import { View, Text, Button, Pressable } from "react-native";
import { router, useFocusEffect } from "expo-router";
import api from "../../services/api";

export default function Home(){
  const [data,setData]=useState({ student: null, sessions: [] });
  const [loading,setLoading]=useState(true);

  const load=async()=>{
    setLoading(true);
    try {
      const response=await api.get('/student/meals/today');
      setData(response);
    } catch (err) {
      if (err.message === "Unauthorized") {
        router.replace("/(auth)/login");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(()=>{ load(); },[]);
  useFocusEffect(useCallback(() => { load(); }, []));

  const openMeal=async(id)=>{await api.post(`/student/meals/${id}/tick`); load();};
  const cancelMeal=async(id)=>{await api.del(`/student/meals/${id}/tick`); load();};

  if (loading) return <View style={{ padding: 16 }}><Text>Loading today&apos;s meals...</Text></View>;

  return <View style={{padding:16,gap:14}}>
    <Text style={{fontSize:22,fontWeight:"700"}}>Today&apos;s Meals</Text>
    {data.student?.isFrozen ? <Text style={{color:"red"}}>Account frozen: meal opening disabled until payment is cleared.</Text> : null}
    {data.sessions.map((m)=><View key={m.id} style={{borderWidth:1,borderColor:"#ddd",borderRadius:12,padding:12,gap:8}}>
      <Text style={{fontSize:18,fontWeight:"600", textTransform:"capitalize"}}>{m.mealType}</Text>
      {m.menuItem ? (
        <View style={{flexDirection: "row", justifyContent: "space-between", alignItems: "center"}}>
          <Text style={{fontSize:16, color: "#4b5563", fontStyle: "italic"}}>Today&apos;s Menu: {m.menuItem.name}</Text>
          <Text style={{fontSize:16, fontWeight: "600", color: "#2563eb"}}>Rs. {m.menuItem.price}</Text>
        </View>
      ) : null}
      <Text>Status: {m.status}</Text>
      <Text>Deadline: {new Date(m.deadline).toLocaleTimeString()}</Text>
      {m.mealType === "breakfast" ? (
        <Pressable onPress={() => router.push("/breakfast")} style={{backgroundColor:"#111827",padding:10,borderRadius:8}}>
          <Text style={{color:"white"}}>Select Breakfast Items</Text>
        </Pressable>
      ) : null}
      {m.mealType !== "breakfast" && m.canOpen ? <Button title={`Open ${m.mealType}`} onPress={()=>openMeal(m.id)} /> : null}
      {m.mealType !== "breakfast" && m.status === "opened" && m.canOpen ? <Button title={`Cancel ${m.mealType}`} onPress={()=>cancelMeal(m.id)} color="#b91c1c" /> : null}
      {m.mealTicks?.length ? <Text>Opened items: {m.mealTicks.map((tick)=>tick.menuItem?.name || m.mealType).join(", ")}</Text> : null}
    </View>)}
  </View>;
}
