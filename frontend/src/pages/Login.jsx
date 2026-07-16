import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScanFace, Shield, GraduationCap, User, Lock, Loader2 } from "lucide-react";

const CREDS = {
  admin: { email: "admin@school.edu", password: "admin123" },
  teacher: { email: "sarah.chen@school.edu", password: "teacher123" },
  student: { email: "alex.j@school.edu", password: "student123" },
};

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [role, setRole] = useState("admin");
  const [email, setEmail] = useState(CREDS.admin.email);
  const [password, setPassword] = useState(CREDS.admin.password);
  const [loading, setLoading] = useState(false);

  const onRoleChange = (r) => {
    setRole(r);
    setEmail(CREDS[r].email);
    setPassword(CREDS[r].password);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const u = await login(email, password);
      toast.success(`Welcome, ${u.name}`);
      if (u.role === "admin") nav("/admin");
      else if (u.role === "teacher") nav("/teacher");
      else nav("/student");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-50 overflow-hidden">
      {/* LEFT - Form */}
      <div className="w-full lg:w-[45%] relative flex items-center justify-center p-8">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-40"
          style={{ backgroundImage: "url(https://images.unsplash.com/photo-1736843640242-f29cc14bb70e?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1NzZ8MHwxfHNlYXJjaHwxfHxhYnN0cmFjdCUyMGJsdWUlMjBnbGFzcyUyMHRlY2hub2xvZ3klMjBiYWNrZ3JvdW5kfGVufDB8fHx8MTc4NDA0NjA0OHww&ixlib=rb-4.1.0&q=85)" }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950/80 via-indigo-950/60 to-slate-950/90" />

        <div className="relative z-10 w-full max-w-md">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-xl bg-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <ScanFace className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="font-display text-2xl font-black tracking-tight">Presently</div>
              <div className="text-xs uppercase tracking-[0.2em] text-slate-400">AI Attendance</div>
            </div>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tighter mb-2">
            Welcome back.
          </h1>
          <p className="text-slate-400 mb-8">Sign in to continue to your dashboard.</p>

          <Tabs value={role} onValueChange={onRoleChange} className="mb-6">
            <TabsList className="grid w-full grid-cols-3 bg-slate-900/50 border border-white/10 backdrop-blur h-12" data-testid="role-tabs">
              <TabsTrigger value="admin" data-testid="role-admin" className="data-[state=active]:bg-indigo-500 data-[state=active]:text-white gap-2">
                <Shield className="w-4 h-4" />Admin
              </TabsTrigger>
              <TabsTrigger value="teacher" data-testid="role-teacher" className="data-[state=active]:bg-indigo-500 data-[state=active]:text-white gap-2">
                <User className="w-4 h-4" />Teacher
              </TabsTrigger>
              <TabsTrigger value="student" data-testid="role-student" className="data-[state=active]:bg-indigo-500 data-[state=active]:text-white gap-2">
                <GraduationCap className="w-4 h-4" />Student
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <form onSubmit={onSubmit} className="space-y-4" data-testid="login-form">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-xs uppercase tracking-[0.2em] text-slate-400">Email</Label>
              <Input id="email" data-testid="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                className="h-12 bg-slate-900/50 border-white/10 text-slate-50" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-xs uppercase tracking-[0.2em] text-slate-400">Password</Label>
              <Input id="password" data-testid="login-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                className="h-12 bg-slate-900/50 border-white/10 text-slate-50" required />
            </div>
            <Button type="submit" disabled={loading} data-testid="login-submit"
              className="w-full h-12 bg-indigo-500 hover:bg-indigo-600 text-white font-semibold rounded-lg transition-colors">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Lock className="w-4 h-4 mr-2" />Sign in</>}
            </Button>
          </form>

          <div className="mt-6 p-4 rounded-lg bg-slate-900/40 border border-white/5 text-xs text-slate-400 font-mono">
            <div className="font-bold text-slate-300 mb-1 uppercase tracking-widest not-italic">Demo credentials</div>
            <div>{CREDS[role].email} / {CREDS[role].password}</div>
          </div>
        </div>
      </div>

      {/* RIGHT - Hero image */}
      <div className="hidden lg:block flex-1 relative">
        <img src="https://images.pexels.com/photos/31656148/pexels-photo-31656148.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
          alt="Campus" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-900/40 via-transparent to-slate-950/80" />
        <div className="absolute bottom-12 left-12 right-12 z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur border border-white/20 text-xs uppercase tracking-widest mb-6">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            AI Face Recognition Live
          </div>
          <h2 className="font-display text-4xl xl:text-5xl font-black tracking-tighter mb-4 max-w-lg">
            Take attendance in seconds, not minutes.
          </h2>
          <p className="text-slate-300 max-w-md">
            Real-time browser-based face recognition. Zero external calls. Full privacy.
          </p>
        </div>
      </div>
    </div>
  );
}
