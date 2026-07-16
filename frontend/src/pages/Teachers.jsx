import React, { useEffect, useState } from "react";
import api from "@/lib/apiClient";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { UserPlus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export default function Teachers() {
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "teacher123", phone: "", department: "Computer Science" });

  const load = async () => setRows((await api.get("/teachers")).data);
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/teachers", form);
      toast.success("Teacher added");
      setOpen(false);
      setForm({ name: "", email: "", password: "teacher123", phone: "", department: "Computer Science" });
      load();
    } catch (err) { toast.error(err.response?.data?.detail || "Failed"); }
  };

  const del = async (id) => {
    if (!confirm("Delete teacher?")) return;
    await api.delete(`/teachers/${id}`);
    toast.success("Deleted");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-4xl font-black tracking-tighter">Teachers</h1>
          <p className="text-muted-foreground mt-1">Manage teaching staff.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-indigo-500 hover:bg-indigo-600 text-white gap-2" data-testid="add-teacher-btn">
              <UserPlus className="w-4 h-4" /> Add Teacher
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New Teacher</DialogTitle></DialogHeader>
            <form onSubmit={submit} className="space-y-4">
              <div><Label>Name</Label><Input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} data-testid="teacher-name" /></div>
              <div><Label>Email</Label><Input required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} data-testid="teacher-email" /></div>
              <div><Label>Password</Label><Input required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></div>
              <div><Label>Department</Label><Input value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
              <Button type="submit" className="w-full bg-indigo-500 hover:bg-indigo-600 text-white" data-testid="teacher-submit">Create</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="p-4">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Department</TableHead><TableHead>Phone</TableHead><TableHead></TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(t => (
              <TableRow key={t.id}>
                <TableCell className="font-medium">{t.name}</TableCell>
                <TableCell className="text-muted-foreground">{t.email}</TableCell>
                <TableCell>{t.department}</TableCell>
                <TableCell className="font-mono text-xs">{t.phone || "—"}</TableCell>
                <TableCell><Button variant="ghost" size="sm" onClick={() => del(t.id)}><Trash2 className="w-4 h-4 text-rose-500" /></Button></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No teachers</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
