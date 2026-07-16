import React from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({ label, value, icon: Icon, trend, tone = "indigo", testId }) {
  const tones = {
    indigo: "text-indigo-500 bg-indigo-500/10",
    emerald: "text-emerald-500 bg-emerald-500/10",
    amber: "text-amber-500 bg-amber-500/10",
    rose: "text-rose-500 bg-rose-500/10",
    sky: "text-sky-500 bg-sky-500/10",
  };
  return (
    <Card className="p-6" data-testid={testId}>
      <div className="flex items-start justify-between mb-4">
        <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center", tones[tone])}>
          <Icon className="w-5 h-5" />
        </div>
        {trend && <span className="text-xs font-mono text-muted-foreground">{trend}</span>}
      </div>
      <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2">{label}</div>
      <div className="font-mono text-3xl font-bold tracking-tight">{value}</div>
    </Card>
  );
}
