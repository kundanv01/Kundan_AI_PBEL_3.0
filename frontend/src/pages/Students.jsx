import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "@/lib/apiClient";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Search, UserPlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";

export default function Students() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const perPage = 10;

  const load = async () => {
    const { data } = await api.get(`/students?q=${encodeURIComponent(q)}`);
    setRows(data);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [q]);

  const paginated = rows.slice((page - 1) * perPage, page * perPage);
  const totalPages = Math.max(1, Math.ceil(rows.length / perPage));

  const del = async (id) => {
    if (!confirm("Delete this student?")) return;
    try {
      await api.delete(`/students/${id}`);
      toast.success("Deleted");
      load();
    } catch { toast.error("Delete failed"); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-4xl font-black tracking-tighter">Students</h1>
          <p className="text-muted-foreground mt-1">Register students with face data for AI attendance.</p>
        </div>
        <Link to="/students/register">
          <Button className="bg-indigo-500 hover:bg-indigo-600 text-white gap-2" data-testid="add-student-btn">
            <UserPlus className="w-4 h-4" /> Register Student
          </Button>
        </Link>
      </div>

      <Card className="p-4">
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by name, roll number or email…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }}
            className="pl-9 h-11" data-testid="students-search" />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Roll</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Dept</TableHead>
              <TableHead>Sem</TableHead>
              <TableHead>Sec</TableHead>
              <TableHead>Face</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.map(s => (
              <TableRow key={s.id} data-testid={`student-row-${s.roll_number}`}>
                <TableCell className="font-mono">{s.roll_number}</TableCell>
                <TableCell className="font-medium">{s.name}</TableCell>
                <TableCell className="text-muted-foreground text-sm">{s.email}</TableCell>
                <TableCell>{s.department}</TableCell>
                <TableCell>{s.semester}</TableCell>
                <TableCell>{s.section}</TableCell>
                <TableCell>
                  <span className={`text-xs font-bold px-2 py-1 rounded ${s.face_descriptors?.length ? "bg-emerald-500/10 text-emerald-500" : "bg-amber-500/10 text-amber-500"}`}>
                    {s.face_descriptors?.length ? `${s.face_descriptors.length} samples` : "Not registered"}
                  </span>
                </TableCell>
                <TableCell>
                  {user?.role === "admin" && (
                    <Button variant="ghost" size="sm" onClick={() => del(s.id)} data-testid={`delete-student-${s.roll_number}`}>
                      <Trash2 className="w-4 h-4 text-rose-500" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {paginated.length === 0 && (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No students</TableCell></TableRow>
            )}
          </TableBody>
        </Table>

        <div className="flex items-center justify-between mt-4">
          <div className="text-xs text-muted-foreground font-mono">{rows.length} total · Page {page}/{totalPages}</div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Prev</Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
