import React from "react";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";

export default function Profile() {
  const { user } = useAuth();
  if (!user) return null;
  const initials = (user.name || "?").split(" ").map(s => s[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tighter">Profile</h1>
        <p className="text-muted-foreground mt-1">Your account details.</p>
      </div>
      <Card className="p-8">
        <div className="flex items-center gap-6 mb-8">
          <div className="w-24 h-24 rounded-2xl bg-indigo-500 text-white flex items-center justify-center text-3xl font-black shadow-lg shadow-indigo-500/30">
            {initials}
          </div>
          <div>
            <div className="font-display font-bold text-2xl">{user.name}</div>
            <div className="text-muted-foreground">{user.email}</div>
            <div className="text-xs uppercase tracking-widest text-indigo-500 mt-1 font-bold">{user.role}</div>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          {user.roll_number && (<><dt className="text-muted-foreground">Roll</dt><dd className="font-mono">{user.roll_number}</dd></>)}
          {user.department && (<><dt className="text-muted-foreground">Department</dt><dd>{user.department}</dd></>)}
          {user.semester && (<><dt className="text-muted-foreground">Semester</dt><dd className="font-mono">{user.semester}</dd></>)}
          {user.section && (<><dt className="text-muted-foreground">Section</dt><dd className="font-mono">{user.section}</dd></>)}
          {user.phone && (<><dt className="text-muted-foreground">Phone</dt><dd className="font-mono">{user.phone}</dd></>)}
        </dl>
      </Card>
    </div>
  );
}
