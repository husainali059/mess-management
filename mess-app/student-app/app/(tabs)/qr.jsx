import { useEffect, useState } from "react";
import { View, Text } from "react-native";
import QRCode from "react-native-qrcode-svg";
import api from "../../services/api";

export default function QRPage(){
  const [qr,setQr]=useState("");
  const [student,setStudent]=useState(null);
  useEffect(()=>{
    api.get('/student/qr').then((r)=>setQr(r.qrPayload));
    api.get('/student/me').then((r)=>setStudent(r));
  },[]);
  return <View style={{flex:1,justifyContent:'center',alignItems:'center',gap:12,padding:16}}>
    {qr ? <QRCode value={qr} size={220} /> : <Text>Loading QR...</Text>}
    {student ? <><Text style={{fontSize:18,fontWeight:"600"}}>{student.name}</Text><Text>{student.rollNumber}</Text></> : null}
  </View>;
}
