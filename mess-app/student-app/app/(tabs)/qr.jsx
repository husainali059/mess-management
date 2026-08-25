import { useEffect, useState } from "react";
import { View, Text } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { router } from "expo-router";
import api, { errorMessage } from "../../services/api";

export default function QRPage(){
  const [qr,setQr]=useState("");
  const [student,setStudent]=useState(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    const onError=(fallback)=>(err)=>{
      if (err.status === 401) {
        router.replace("/(auth)/login");
        return;
      }
      setError(errorMessage(err, fallback));
    };
    api.get('/student/qr').then((r)=>setQr(r.qrPayload)).catch(onError("Failed to load your QR code."));
    api.get('/student/me').then((r)=>setStudent(r)).catch(onError("Failed to load your profile."));
  },[]);
  return <View style={{flex:1,justifyContent:'center',alignItems:'center',gap:12,padding:16}}>
    {error ? <Text style={{color:"red"}}>{error}</Text> : null}
    {qr ? <QRCode value={qr} size={220} /> : error ? null : <Text>Loading QR...</Text>}
    {student ? <><Text style={{fontSize:18,fontWeight:"600"}}>{student.name}</Text><Text>{student.rollNumber}</Text></> : null}
  </View>;
}
