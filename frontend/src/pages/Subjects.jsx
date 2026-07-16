import React, { useEffect, useState } from "react";
import api from "@/lib/apiClient";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";

export default function Subjects() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", department: "Computer Science", semester: "3", teacher_id: "" });

  const load = async () => setRows((await api.get("/subjects")).data);
  useEffect(() => {
    load();
    if (user?.role === "admin") api.get("/teachers").then(r => setTeachers(r.data));
  }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/subjects", form);
      toast.success("Subject added");
      setOpen(false);
      setForm({ name: "", code: "", department: "Computer Science", semester: "3", teacher_id: "" });
      load();
    } catch { toast.error("Failed"); }
  };

  const del = async (id) => {
    if (!confirm("Delete?")) return;
    await api.delete(`/subjects/${id}`);
    toast.success("Deleted");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-4xl font-black tracking-tighter">Subjects</h1>
          <p className="text-muted-foreground mt-1">Manage courses across departments.</p>
        </div>
        {user?.role === "admin" && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-indigo-500 hover:bg-indigo-600 text-white gap-2"><Plus className="w-4 h-4" /> Add Subject</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>New Subject</DialogTitle></DialogHeader>
              <form onSubmit={submit} className="space-y-4">
                <div><Label>Name</Label><Input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
                <div><Label>Code</Label><Input required value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} /></div>
                <div><Label>Department</Label><Input value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} /></div>
                <div><Label>Semester</Label><Input value={form.semester} onChange={e => setForm({ ...form, semester: e.target.value })} /></div>
                <div>
                  <Label>Teacher</Label>
                  <Select value={form.teacher_id} onValueChange={(v) => setForm({ ...form, teacher_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select teacher" /></SelectTrigger>
                    <SelectContent>
                      {teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="w-full bg-indigo-500 hover:bg-indigo-600 text-white">Create</Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card className="p-4">
        <Table>
          <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Dept</TableHead><TableHead>Sem</TableHead><TableHead></TableHead></TableRow></TableHeader>
          <TableBody>
            {rows.map(s => (
              <TableRow key={s.id}>
                <TableCell className="font-mono font-bold">{s.code}</TableCell>
                <TableCell>{s.name}</TableCell>
                <TableCell>{s.department}</TableCell>
                <TableCell>{s.semester}</TableCell>
                <TableCell>{user?.role === "admin" && <Button variant="ghost" size="sm" onClick={() => del(s.id)}><Trash2 className="w-4 h-4 text-rose-500" /></Button>}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No subjects</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
