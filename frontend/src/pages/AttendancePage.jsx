import React, { useEffect, useState } from "react";
import api from "@/lib/apiClient";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";

export default function AttendancePage() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [f, setF] = useState({ subject_id: "", date_from: "", date_to: "" });

  const load = async () => {
    const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    const { data } = await api.get(`/attendance?${params}`);
    setRows(data);
  };

  useEffect(() => {
    api.get("/subjects").then(r => setSubjects(r.data));
    load();
    // eslint-disable-next-line
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tighter">Attendance Records</h1>
        <p className="text-muted-foreground mt-1">Browse and filter attendance history.</p>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
          <Select value={f.subject_id} onValueChange={(v) => setF({ ...f, subject_id: v === "all" ? "" : v })}>
            <SelectTrigger data-testid="filter-subject"><SelectValue placeholder="All subjects" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All subjects</SelectItem>
              {subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.code} · {s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input type="date" value={f.date_from} onChange={(e) => setF({ ...f, date_from: e.target.value })} />
          <Input type="date" value={f.date_to} onChange={(e) => setF({ ...f, date_to: e.target.value })} />
          <Button onClick={load} className="bg-indigo-500 hover:bg-indigo-600 text-white" data-testid="apply-filters">Apply</Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Roll</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Confidence</TableHead>
              <TableHead>Method</TableHead>
              {user?.role !== "student" && <TableHead>Teacher</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(r => (
              <TableRow key={r.id}>
                <TableCell className="font-mono text-xs">{r.date}</TableCell>
                <TableCell className="font-mono">{r.roll_number || "—"}</TableCell>
                <TableCell className="font-medium">{r.student_name}</TableCell>
                <TableCell>{r.subject_name}</TableCell>
                <TableCell>
                  <span className={`text-xs font-bold px-2 py-1 rounded ${r.status === "present" ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"}`}>{r.status}</span>
                </TableCell>
                <TableCell className="font-mono">{(r.confidence * 100).toFixed(1)}%</TableCell>
                <TableCell className="text-xs uppercase tracking-wider text-muted-foreground">{r.method}</TableCell>
                {user?.role !== "student" && <TableCell className="text-sm">{r.teacher_name}</TableCell>}
              </TableRow>
            ))}
            {rows.length === 0 && <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No records</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
