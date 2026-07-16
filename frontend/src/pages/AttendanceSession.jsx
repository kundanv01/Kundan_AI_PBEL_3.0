import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "@/lib/apiClient";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { loadFaceModels, faceapi, detectorOptions, matchDescriptor } from "@/lib/faceApi";
import { Camera, Play, StopCircle, ScanFace, CheckCircle2, AlertCircle } from "lucide-react";

export default function AttendanceSession() {
  const [params] = useSearchParams();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const runningRef = useRef(false);
  const studentsRef = useRef([]);
  const markedRef = useRef(new Set());

  const [modelsReady, setModelsReady] = useState(false);
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState(params.get("subject") || "");
  const [running, setRunning] = useState(false);
  const [recognized, setRecognized] = useState([]); // {id,name,roll,confidence,time,image}
  const [unknownCount, setUnknownCount] = useState(0);

  useEffect(() => {
    loadFaceModels().then(() => setModelsReady(true)).catch(() => toast.error("Failed to load AI"));
    api.get("/subjects").then(r => setSubjects(r.data));
    api.get("/students").then(r => { studentsRef.current = r.data.filter(s => s.face_descriptors?.length); });
    return () => stop();
    // eslint-disable-next-line
  }, []);

  const drawBox = (ctx, box, label, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(box.x, box.y, box.width, box.height);
    ctx.fillStyle = color;
    ctx.font = "bold 14px 'JetBrains Mono', monospace";
    const textW = ctx.measureText(label).width + 12;
    ctx.fillRect(box.x, box.y - 24, textW, 24);
    ctx.fillStyle = "#fff";
    ctx.fillText(label, box.x + 6, box.y - 8);
  };

  const captureThumbnail = (video) => {
    const c = document.createElement("canvas");
    c.width = 120; c.height = 90;
    c.getContext("2d").drawImage(video, 0, 0, 120, 90);
    return c.toDataURL("image/jpeg", 0.6);
  };

  const loop = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");

    while (runningRef.current) {
      const detections = await faceapi
        .detectAllFaces(video, detectorOptions)
        .withFaceLandmarks()
        .withFaceDescriptors();

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let localUnknown = 0;

      for (const d of detections) {
        const desc = Array.from(d.descriptor);
        const match = matchDescriptor(desc, studentsRef.current, 0.55);
        if (match && match.confidence >= 0.5) {
          const conf = match.confidence;
          drawBox(ctx, d.detection.box, `${match.student.name} · ${(conf * 100).toFixed(0)}%`, "#10B981");
          if (conf >= 0.55 && !markedRef.current.has(match.student.id)) {
            markedRef.current.add(match.student.id);
            const image = captureThumbnail(video);
            try {
              const { data } = await api.post("/attendance/mark", {
                student_id: match.student.id,
                subject_id: subjectId,
                confidence: conf,
                captured_image: image,
                status: "present",
                method: "ai",
              });
              if (!data.duplicate) {
                setRecognized(prev => [{
                  id: match.student.id, name: match.student.name,
                  roll: match.student.roll_number, confidence: conf,
                  time: new Date().toLocaleTimeString(), image
                }, ...prev]);
                toast.success(`${match.student.name} marked present`, { duration: 2000 });
              }
            } catch (e) { console.error(e); }
          }
        } else {
          drawBox(ctx, d.detection.box, "UNKNOWN", "#EF4444");
          localUnknown++;
        }
      }
      setUnknownCount(localUnknown);
      await new Promise(r => setTimeout(r, 250));
    }
  };

  const start = async () => {
    if (!subjectId) { toast.error("Select a subject first"); return; }
    if (!modelsReady) { toast.error("AI models still loading"); return; }
    if (studentsRef.current.length === 0) { toast.error("No students with face data. Register faces first."); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      markedRef.current = new Set();
      runningRef.current = true;
      setRunning(true);
      loop();
    } catch { toast.error("Camera denied"); }
  };

  const stop = () => {
    runningRef.current = false;
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setRunning(false);
  };

  const currentSubject = subjects.find(s => s.id === subjectId);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-4xl font-black tracking-tighter">AI Attendance Session</h1>
          <p className="text-muted-foreground mt-1">Real-time face recognition powered by face-api.js</p>
        </div>
        <div className="flex gap-3 items-center">
          <Select value={subjectId} onValueChange={setSubjectId} disabled={running}>
            <SelectTrigger className="w-64 h-11" data-testid="session-subject"><SelectValue placeholder="Select subject" /></SelectTrigger>
            <SelectContent>
              {subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.code} · {s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {!running ? (
            <Button onClick={start} disabled={!modelsReady} className="h-11 bg-indigo-500 hover:bg-indigo-600 text-white gap-2 px-6" data-testid="start-attendance-btn">
              <Play className="w-4 h-4" /> Start
            </Button>
          ) : (
            <Button onClick={stop} variant="destructive" className="h-11 gap-2 px-6" data-testid="stop-attendance-btn">
              <StopCircle className="w-4 h-4" /> Stop
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-4 bg-slate-950 text-white border-indigo-500/30" style={{ boxShadow: "0 0 40px rgba(79,70,229,0.15)" }}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${running ? "bg-emerald-400 animate-pulse" : "bg-slate-600"}`} />
              <span className="text-xs uppercase tracking-widest font-bold">{running ? "LIVE" : "Idle"}</span>
              {currentSubject && <Badge variant="secondary" className="font-mono">{currentSubject.code}</Badge>}
            </div>
            <div className="flex gap-4 text-xs font-mono">
              <span className="text-emerald-400">✓ {recognized.length}</span>
              <span className="text-rose-400">? {unknownCount}</span>
            </div>
          </div>
          <div className="relative rounded-xl overflow-hidden aspect-video bg-slate-900">
            <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
            {!running && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/70 backdrop-blur">
                <ScanFace className="w-20 h-20 text-indigo-400 mb-4" />
                <div className="text-sm text-slate-300">Select a subject and press Start</div>
              </div>
            )}
            {running && <div className="absolute inset-0 pointer-events-none scan-line" />}
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Recognized</div>
              <div className="font-display font-bold text-lg">Live Roster</div>
            </div>
            <Badge className="font-mono bg-emerald-500/10 text-emerald-500 border-emerald-500/20">{recognized.length}</Badge>
          </div>
          <div className="space-y-2 max-h-[520px] overflow-y-auto">
            {recognized.length === 0 && (
              <div className="text-sm text-muted-foreground text-center py-8">
                <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-40" />
                No students recognized yet
              </div>
            )}
            {recognized.map(r => (
              <div key={r.id} className="flex items-center gap-3 p-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5">
                {r.image ? <img src={r.image} alt={r.name} className="w-12 h-12 rounded-lg object-cover" /> :
                  <div className="w-12 h-12 rounded-lg bg-indigo-500/20 flex items-center justify-center"><CheckCircle2 className="w-6 h-6 text-emerald-500" /></div>}
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">{r.name}</div>
                  <div className="text-xs text-muted-foreground font-mono">{r.roll} · {r.time}</div>
                </div>
                <div className="text-xs font-mono font-bold text-emerald-500">{(r.confidence * 100).toFixed(0)}%</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
