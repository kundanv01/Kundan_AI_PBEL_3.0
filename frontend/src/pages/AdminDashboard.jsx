import React, { useEffect, useState } from "react";
import api from "@/lib/apiClient";
import { StatCard } from "@/components/StatCard";
import { Card } from "@/components/ui/card";
import { Users, GraduationCap, BookOpen, TrendingUp, CheckCircle2, XCircle, ScanFace } from "lucide-react";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, BarChart, Bar, CartesianGrid, PieChart, Pie, Cell } from "recharts";
import { toast } from "sonner";

const COLORS = ["#4F46E5", "#0EA5E9", "#10B981", "#F59E0B", "#EF4444"];

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get("/dashboard/stats").then(r => setStats(r.data)).catch(() => toast.error("Failed to load stats"));
  }, []);

  if (!stats) return <div className="text-muted-foreground">Loading dashboard…</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tighter">Admin Overview</h1>
        <p className="text-muted-foreground mt-1">Real-time snapshot of attendance across your institution.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger-fade">
        <StatCard label="Total Students" value={stats.total_students} icon={GraduationCap} tone="indigo" testId="stat-students" />
        <StatCard label="Present Today" value={stats.present_today} icon={CheckCircle2} tone="emerald" testId="stat-present" />
        <StatCard label="Absent Today" value={stats.absent_today} icon={XCircle} tone="rose" testId="stat-absent" />
        <StatCard label="Attendance %" value={`${stats.attendance_percentage}%`} icon={TrendingUp} tone="sky" testId="stat-percentage" />
        <StatCard label="Teachers" value={stats.total_teachers} icon={Users} tone="indigo" />
        <StatCard label="Subjects" value={stats.total_subjects} icon={BookOpen} tone="amber" />
        <StatCard label="AI Accuracy" value={`${stats.ai_accuracy}%`} icon={ScanFace} tone="sky" trend="last 30 days" />
        <StatCard label="Health" value="Operational" icon={CheckCircle2} tone="emerald" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Attendance Trend</div>
              <div className="font-display font-bold text-xl">Last 7 days</div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={stats.weekly}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => v.slice(5)} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
              <Line type="monotone" dataKey="count" stroke="#4F46E5" strokeWidth={2.5} dot={{ fill: "#4F46E5", r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-6">
          <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Subject-wise</div>
          <div className="font-display font-bold text-xl mb-6">Attendance Rate</div>
          {stats.subject_stats.length === 0 ? (
            <div className="text-sm text-muted-foreground py-10 text-center">No attendance data yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={stats.subject_stats} dataKey="present" nameKey="subject" cx="50%" cy="50%" outerRadius={90} label={(e) => e.code}>
                  {stats.subject_stats.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      <Card className="p-6">
        <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Monthly</div>
        <div className="font-display font-bold text-xl mb-6">Attendance Volume (30d)</div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={stats.monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={10} tickFormatter={(v) => v.slice(8)} />
            <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
            <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
            <Bar dataKey="count" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}
