import React, { useState } from "react";
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import {
  ScanFace, LayoutDashboard, Users, GraduationCap, BookOpen,
  ClipboardCheck, FileBarChart, LogOut, Sun, Moon, User, Camera, Menu, X
} from "lucide-react";

const NAV = {
  admin: [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { to: "/students", label: "Students", icon: GraduationCap },
    { to: "/teachers", label: "Teachers", icon: Users },
    { to: "/subjects", label: "Subjects", icon: BookOpen },
    { to: "/attendance", label: "Attendance", icon: ClipboardCheck },
    { to: "/reports", label: "Reports", icon: FileBarChart },
  ],
  teacher: [
    { to: "/teacher", label: "Dashboard", icon: LayoutDashboard },
    { to: "/session", label: "Take Attendance", icon: Camera },
    { to: "/students", label: "Students", icon: GraduationCap },
    { to: "/subjects", label: "My Subjects", icon: BookOpen },
    { to: "/attendance", label: "Attendance", icon: ClipboardCheck },
    { to: "/reports", label: "Reports", icon: FileBarChart },
  ],
  student: [
    { to: "/student", label: "Dashboard", icon: LayoutDashboard },
    { to: "/attendance", label: "My Attendance", icon: ClipboardCheck },
    { to: "/profile", label: "Profile", icon: User },
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);

  const items = NAV[user?.role] || [];

  const onLogout = async () => {
    await logout();
    nav("/login");
  };

  const initials = (user?.name || "?").split(" ").map(s => s[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar */}
      <aside className={`fixed lg:static inset-y-0 left-0 z-40 w-64 border-r border-border bg-card transition-transform ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="h-full flex flex-col">
          <div className="p-6 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/30">
              <ScanFace className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-display font-black text-lg leading-none">Presently</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mt-1">AI Attendance</div>
            </div>
          </div>

          <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
            {items.map((it) => {
              const Icon = it.icon;
              return (
                <NavLink
                  key={it.to}
                  to={it.to}
                  onClick={() => setOpen(false)}
                  data-testid={`nav-${it.to.replace('/', '')}`}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-l-2 border-indigo-500"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {it.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="p-3 border-t border-border space-y-2">
            <div className="flex items-center gap-3 p-2 rounded-lg">
              <div className="w-9 h-9 rounded-full bg-indigo-500 text-white flex items-center justify-center font-bold text-sm">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-sm truncate">{user?.name}</div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">{user?.role}</div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={toggle} className="flex-1" data-testid="theme-toggle">
                {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </Button>
              <Button variant="outline" size="sm" onClick={onLogout} data-testid="logout-btn" className="flex-1">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border flex items-center px-4 lg:px-8 gap-4 bg-background/80 backdrop-blur-md sticky top-0 z-20">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(!open)}>
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </Button>
          <div className="font-display font-bold text-lg tracking-tight capitalize">
            {loc.pathname.replace("/", "") || "Dashboard"}
          </div>
        </header>
        <main className="flex-1 p-4 lg:p-8 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
