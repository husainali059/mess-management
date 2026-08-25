import { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { router } from "expo-router";
import api, { errorMessage } from "../../services/api";

export default function Bill(){
  const [bill,setBill]=useState(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    api.get('/student/bill/current')
      .then((r)=>setBill(r))
      .catch((err)=>{
        if (err.status === 401) {
          router.replace("/(auth)/login");
          return;
        }
        setError(errorMessage(err, "Failed to load your current bill."));
      });
  },[]);
  if(error) return <Text style={{padding:16,color:"red"}}>{error}</Text>;
  if(!bill) return <Text>Loading...</Text>;
  return <ScrollView style={{padding:16}}>
    <Text style={{fontSize:22,fontWeight:"700"}}>Current Bill</Text>
    <Text>Total: Rs.{bill.totalAmount}</Text>
    <Text>Status: {bill.isPaid ? 'Paid':'Unpaid'}</Text>
    <Pressable onPress={() => router.push("/bill-history")} style={{backgroundColor:"#111827",padding:10,borderRadius:8,marginTop:12,marginBottom:12}}>
      <Text style={{color:"white"}}>View Bill History</Text>
    </Pressable>
    {!bill.billItems?.length ? <Text style={{marginTop:12}}>No charges yet for this month.</Text> : null}
    {bill.billItems?.map((i)=><View key={i.id} style={{paddingVertical:8}}><Text>{i.description}</Text><Text>Rs.{i.amount}</Text></View>)}
  </ScrollView>;
}
