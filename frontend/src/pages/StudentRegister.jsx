import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/lib/apiClient";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { loadFaceModels, faceapi, detectorOptions } from "@/lib/faceApi";
import { Camera, ScanFace, Check } from "lucide-react";

const REQUIRED_SAMPLES = 10;

export default function StudentRegister() {
  const nav = useNavigate();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [descriptors, setDescriptors] = useState([]);
  const [form, setForm] = useState({
    name: "", email: "", roll_number: "", phone: "",
    department: "Computer Science", semester: "3", section: "A",
    password: "student123",
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadFaceModels()
      .then(() => setModelsReady(true))
      .catch(() => toast.error("Failed to load AI models"));
    return () => stopCamera();
    // eslint-disable-next-line
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCapturing(true);
      captureLoop();
    } catch { toast.error("Camera access denied"); }
  };

  const stopCamera = () => {
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setCapturing(false);
  };

  const captureLoop = async () => {
    if (!videoRef.current || !modelsReady) return;
    let collected = [...descriptors];
    while (collected.length < REQUIRED_SAMPLES && streamRef.current) {
      const det = await faceapi
        .detectSingleFace(videoRef.current, detectorOptions)
        .withFaceLandmarks()
        .withFaceDescriptor();
      if (det && det.detection.score > 0.7) {
        collected = [...collected, Array.from(det.descriptor)];
        setDescriptors(collected);
      }
      await new Promise(r => setTimeout(r, 350));
    }
    stopCamera();
    toast.success(`Captured ${collected.length} face samples`);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (descriptors.length < 3) { toast.error("Capture face samples first"); return; }
    setSubmitting(true);
    try {
      await api.post("/students", { ...form, face_descriptors: descriptors });
      toast.success("Student registered with face data");
      nav("/students");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to register");
    } finally { setSubmitting(false); }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tighter">Register Student</h1>
        <p className="text-muted-foreground mt-1">Enter details and capture {REQUIRED_SAMPLES} face samples for AI training.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <form onSubmit={submit} className="space-y-4" data-testid="register-form">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Full Name</Label><Input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} data-testid="reg-name" /></div>
              <div><Label>Roll Number</Label><Input required value={form.roll_number} onChange={e => setForm({ ...form, roll_number: e.target.value })} data-testid="reg-roll" /></div>
              <div className="col-span-2"><Label>Email</Label><Input required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} data-testid="reg-email" /></div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
              <div><Label>Password</Label><Input value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></div>
              <div><Label>Department</Label><Input value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} /></div>
              <div><Label>Semester</Label><Input value={form.semester} onChange={e => setForm({ ...form, semester: e.target.value })} /></div>
              <div><Label>Section</Label><Input value={form.section} onChange={e => setForm({ ...form, section: e.target.value })} /></div>
            </div>
            <Button type="submit" disabled={submitting || descriptors.length < 3}
              className="w-full h-11 bg-indigo-500 hover:bg-indigo-600 text-white" data-testid="reg-submit">
              {submitting ? "Registering…" : `Register with ${descriptors.length} face samples`}
            </Button>
          </form>
        </Card>

        <Card className="p-6">
          <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2">Face Enrollment</div>
          <div className="font-display font-bold text-xl mb-4">Look straight at the camera</div>

          <div className="relative rounded-xl overflow-hidden border-2 border-indigo-500/30 aspect-video bg-slate-900 shadow-[0_0_40px_rgba(79,70,229,0.15)]">
            <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
            {!capturing && descriptors.length === 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/60 backdrop-blur">
                <ScanFace className="w-16 h-16 text-indigo-400 mb-3" />
                <div className="text-white/80 text-sm">Ready to capture</div>
              </div>
            )}
            {capturing && <div className="absolute inset-0 pointer-events-none scan-line" />}
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between mb-2 text-xs font-mono">
              <span>{descriptors.length} / {REQUIRED_SAMPLES} samples</span>
              {descriptors.length >= REQUIRED_SAMPLES && <span className="text-emerald-500 flex items-center gap-1"><Check className="w-3 h-3" /> Complete</span>}
            </div>
            <Progress value={(descriptors.length / REQUIRED_SAMPLES) * 100} className="h-2" />
          </div>

          <div className="flex gap-2 mt-4">
            <Button onClick={startCamera} disabled={!modelsReady || capturing} className="flex-1 bg-indigo-500 hover:bg-indigo-600 text-white gap-2" data-testid="start-capture-btn">
              <Camera className="w-4 h-4" /> {modelsReady ? (capturing ? "Capturing…" : "Start Capture") : "Loading AI…"}
            </Button>
            {capturing && <Button onClick={stopCamera} variant="outline">Stop</Button>}
            {descriptors.length > 0 && !capturing && <Button onClick={() => setDescriptors([])} variant="outline">Reset</Button>}
          </div>
        </Card>
      </div>
    </div>
  );
}
