import React, { useState } from "react";
import api, { API } from "@/lib/apiClient";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, FileSpreadsheet, Download } from "lucide-react";
import { toast } from "sonner";

export default function Reports() {
  const [f, setF] = useState({ subject_id: "all", date_from: "", date_to: "" });
  const [subjects, setSubjects] = useState([]);

  React.useEffect(() => { api.get("/subjects").then(r => setSubjects(r.data)); }, []);

  const download = async (format) => {
    try {
      const params = new URLSearchParams({ format });
      Object.entries(f).forEach(([k, v]) => { if (v && v !== "all") params.append(k, v); });
      const token = localStorage.getItem("token");
      const res = await fetch(`${API}/reports/export?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance.${format === "excel" ? "xlsx" : format}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${format.toUpperCase()}`);
    } catch { toast.error("Export failed"); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tighter">Reports</h1>
        <p className="text-muted-foreground mt-1">Export attendance in your preferred format.</p>
      </div>

      <Card className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div>
            <label className="text-xs uppercase tracking-widest text-muted-foreground mb-2 block">Subject</label>
            <Select value={f.subject_id} onValueChange={(v) => setF({ ...f, subject_id: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All subjects</SelectItem>
                {subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.code} · {s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs uppercase tracking-widest text-muted-foreground mb-2 block">From</label>
            <Input type="date" value={f.date_from} onChange={(e) => setF({ ...f, date_from: e.target.value })} />
          </div>
          <div>
            <label className="text-xs uppercase tracking-widest text-muted-foreground mb-2 block">To</label>
            <Input type="date" value={f.date_to} onChange={(e) => setF({ ...f, date_to: e.target.value })} />
          </div>
        </div>

        <div className="flex gap-3 flex-wrap">
          <Button onClick={() => download("csv")} className="gap-2" variant="outline" data-testid="export-csv">
            <Download className="w-4 h-4" /> Export CSV
          </Button>
          <Button onClick={() => download("excel")} className="gap-2" variant="outline" data-testid="export-excel">
            <FileSpreadsheet className="w-4 h-4" /> Export Excel
          </Button>
          <Button onClick={() => download("pdf")} className="gap-2 bg-indigo-500 hover:bg-indigo-600 text-white" data-testid="export-pdf">
            <FileText className="w-4 h-4" /> Export PDF
          </Button>
        </div>
      </Card>
    </div>
  );
}
