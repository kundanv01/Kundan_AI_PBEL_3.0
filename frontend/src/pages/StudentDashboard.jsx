import React, { useEffect, useState } from "react";
import api from "@/lib/apiClient";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { StatCard } from "@/components/StatCard";
import { CheckCircle2, TrendingUp, Calendar, BookOpen } from "lucide-react";

export default function StudentDashboard() {
  const [d, setD] = useState(null);
  useEffect(() => { api.get("/dashboard/student").then(r => setD(r.data)); }, []);
  if (!d) return <div className="text-muted-foreground">Loading…</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tighter">My Attendance</h1>
        <p className="text-muted-foreground mt-1">Your performance summary and recent history.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-8 md:col-span-1 flex flex-col items-center justify-center text-center bg-gradient-to-br from-indigo-500 to-indigo-700 text-white border-0">
          <div className="text-xs uppercase tracking-[0.2em] opacity-80 mb-2">Overall</div>
          <div className="font-mono text-6xl font-black">{d.overall_percentage}%</div>
          <div className="text-sm opacity-90 mt-2">{d.attended} / {d.total_sessions} sessions</div>
        </Card>
        <div className="md:col-span-2 grid grid-cols-2 gap-4">
          <StatCard label="Total Sessions" value={d.total_sessions} icon={Calendar} tone="indigo" />
          <StatCard label="Attended" value={d.attended} icon={CheckCircle2} tone="emerald" />
          <StatCard label="Subjects" value={d.subjects.length} icon={BookOpen} tone="sky" />
          <StatCard label="Recent Records" value={d.recent.length} icon={TrendingUp} tone="amber" />
        </div>
      </div>

      <Card className="p-6">
        <div className="font-display font-bold text-xl mb-4">Subject-wise Attendance</div>
        <div className="space-y-4">
          {d.subjects.length === 0 && <div className="text-sm text-muted-foreground">No subjects yet.</div>}
          {d.subjects.map(s => (
            <div key={s.code}>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className="font-medium">{s.subject}</div>
                  <div className="text-xs text-muted-foreground font-mono">{s.code} · {s.attended}/{s.total_sessions} sessions</div>
                </div>
                <span className="font-mono font-bold">{s.percentage}%</span>
              </div>
              <Progress value={s.percentage} className="h-2" />
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <div className="font-display font-bold text-xl mb-4">Recent History</div>
        <div className="space-y-2">
          {d.recent.length === 0 && <div className="text-sm text-muted-foreground">No attendance yet.</div>}
          {d.recent.map(r => (
            <div key={r.id} className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-accent transition-colors">
              <div>
                <div className="font-medium text-sm">{r.subject_name}</div>
                <div className="text-xs text-muted-foreground font-mono">{r.date} · {r.subject_code}</div>
              </div>
              <span className={`text-xs font-bold px-2 py-1 rounded ${r.status === "present" ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"}`}>
                {r.status}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
