import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "@/lib/apiClient";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/StatCard";
import { Camera, BookOpen, Users, ClipboardCheck } from "lucide-react";
import { toast } from "sonner";

export default function TeacherDashboard() {
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get("/subjects").then(r => setSubjects(r.data)),
      api.get("/students").then(r => setStudents(r.data)),
      api.get("/attendance").then(r => setRecent(r.data.slice(0, 8))),
    ]).catch(() => toast.error("Failed to load data"));
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-4xl font-black tracking-tighter">Teacher Console</h1>
          <p className="text-muted-foreground mt-1">Start a smart attendance session in one click.</p>
        </div>
        <Link to="/session">
          <Button size="lg" className="bg-indigo-500 hover:bg-indigo-600 text-white gap-2 h-12 px-6 rounded-lg" data-testid="start-session-btn">
            <Camera className="w-5 h-5" /> Start AI Attendance
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger-fade">
        <StatCard label="My Subjects" value={subjects.length} icon={BookOpen} tone="indigo" />
        <StatCard label="Students" value={students.length} icon={Users} tone="sky" />
        <StatCard label="Records Today" value={recent.filter(r => r.date === new Date().toISOString().slice(0,10)).length} icon={ClipboardCheck} tone="emerald" />
        <StatCard label="Sessions" value={new Set(recent.map(r => `${r.date}-${r.subject_id}`)).size} icon={Camera} tone="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Your Subjects</div>
          <div className="font-display font-bold text-xl mb-4">Ready for attendance</div>
          <div className="space-y-2">
            {subjects.length === 0 && <div className="text-sm text-muted-foreground">No subjects assigned.</div>}
            {subjects.map(s => (
              <div key={s.id} className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-accent transition-colors">
                <div>
                  <div className="font-medium">{s.name}</div>
                  <div className="text-xs text-muted-foreground font-mono">{s.code} · Sem {s.semester}</div>
                </div>
                <Link to={`/session?subject=${s.id}`}>
                  <Button size="sm" variant="outline">Take</Button>
                </Link>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Recent Activity</div>
          <div className="font-display font-bold text-xl mb-4">Last recognitions</div>
          <div className="space-y-2">
            {recent.length === 0 && <div className="text-sm text-muted-foreground">No records yet.</div>}
            {recent.map(r => (
              <div key={r.id} className="flex items-center justify-between p-3 rounded-lg border border-border">
                <div>
                  <div className="font-medium text-sm">{r.student_name}</div>
                  <div className="text-xs text-muted-foreground font-mono">{r.subject_code} · {r.date}</div>
                </div>
                <span className={`text-xs font-bold px-2 py-1 rounded ${r.status === "present" ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"}`}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
