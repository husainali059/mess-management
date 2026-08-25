import { useEffect, useMemo, useState } from "react";
import { Scanner as QrScanner } from "@yudiel/react-qr-scanner";
import api, { errorMessage, isNetworkError } from "../services/api";
import { pushQueue } from "../services/offlineQueue";
import StaffLayout from "../components/StaffLayout";

export default function Scanner(){
  const [qrPayload,setQrPayload]=useState("");
  const [sessionId,setSessionId]=useState("");
  const [result,setResult]=useState(null);
  const [busy,setBusy]=useState(false);
  const [scanLock,setScanLock]=useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/staff/sessions/current").then((response) => {
      if (response.data?.id) setSessionId(response.data.id);
    }).catch((err) => {
      setError(errorMessage(err, "Failed to load the current session."));
    });
  }, []);

  const resultStyle = useMemo(() => {
    if (!result) return {};
    return result.result === "success"
      ? { background: "#dcfce7", color: "#166534", padding: 16, borderRadius: 12 }
      : { background: "#fee2e2", color: "#991b1b", padding: 16, borderRadius: 12 };
  }, [result]);

  const onScan=async(payload)=>{
    if (!payload || !sessionId || busy || scanLock) return;
    setBusy(true);
    setScanLock(true);
    setError("");
    try {
      const {data}=await api.post('/staff/scan',{qrPayload: payload,sessionId});
      setQrPayload(payload);
      setResult(data);
    }
    catch (err) {
      setQrPayload(payload);
      if (isNetworkError(err)) {
        pushQueue({ qrPayload: payload, sessionId, scannedAt: new Date().toISOString(), result: "success" });
        setResult({ result: "queued_offline", studentName: "Pending sync" });
      } else {
        // The server rejected this scan, so it must not be queued as a valid meal.
        setResult(err.response.data?.result ? err.response.data : { result: "rejected" });
        setError(errorMessage(err, "Scan rejected."));
      }
    } finally {
      setBusy(false);
      setTimeout(() => setScanLock(false), 1500);
    }
  };

  return <StaffLayout title="QR Scanner">
    <div className="scanner-grid">
      <div>
        <label>Session ID</label>
        <input placeholder="Session ID" value={sessionId} onChange={(e)=>setSessionId(e.target.value)} />
        <button className="btn btn-secondary" onClick={() => setCameraEnabled((v) => !v)}>
          {cameraEnabled ? "Disable Camera" : "Enable Camera"}
        </button>
      </div>
      {cameraEnabled ? <div style={{maxWidth:420}}>
        <QrScanner
          onScan={(detectedCodes) => {
            const rawValue = detectedCodes?.[0]?.rawValue;
            if (rawValue) onScan(rawValue);
          }}
          onError={(err) => {
            console.error("QR camera error:", err);
            setError("Camera unavailable. Use the manual fallback below.");
          }}
          constraints={{ facingMode: "environment" }}
        />
      </div> : null}
    </div>
    {error ? <p className="error-text">{error}</p> : null}
    <p className="muted">Manual fallback</p>
    <input placeholder="Paste QR payload" value={qrPayload} onChange={(e)=>setQrPayload(e.target.value)} />
    <button className="btn" onClick={() => onScan(qrPayload)} disabled={!sessionId || !qrPayload || busy}>{busy ? "Checking..." : "Verify QR"}</button>
    {result ? <div style={resultStyle}>
      <h3 style={{marginTop:0}}>{result.result.toUpperCase()}</h3>
      {result.studentName ? <p><strong>Student:</strong> {result.studentName} ({result.rollNumber})</p> : null}
      {result.messName ? <p><strong>Mess:</strong> {result.messName}</p> : null}
      {result.mealType ? <p><strong>Meal:</strong> {result.mealType}</p> : null}
      {result.collectedItems?.length ? <p><strong>Items:</strong> {result.collectedItems.join(", ")}</p> : null}
    </div> : null}
  </StaffLayout>;
}
