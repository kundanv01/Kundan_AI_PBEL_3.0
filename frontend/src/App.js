import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import Login from "@/pages/Login";
import Layout from "@/pages/Layout";
import AdminDashboard from "@/pages/AdminDashboard";
import TeacherDashboard from "@/pages/TeacherDashboard";
import StudentDashboard from "@/pages/StudentDashboard";
import Students from "@/pages/Students";
import Teachers from "@/pages/Teachers";
import Subjects from "@/pages/Subjects";
import Attendance from "@/pages/AttendancePage";
import Reports from "@/pages/Reports";
import AttendanceSession from "@/pages/AttendanceSession";
import StudentRegister from "@/pages/StudentRegister";
import Profile from "@/pages/Profile";

function ProtectedRoute({ children, allow }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (allow && !allow.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "admin") return <Navigate to="/admin" replace />;
  if (user.role === "teacher") return <Navigate to="/teacher" replace />;
  return <Navigate to="/student" replace />;
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Toaster position="bottom-right" richColors closeButton />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<HomeRedirect />} />

            <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
              <Route path="/admin" element={<ProtectedRoute allow={["admin"]}><AdminDashboard /></ProtectedRoute>} />
              <Route path="/teacher" element={<ProtectedRoute allow={["teacher", "admin"]}><TeacherDashboard /></ProtectedRoute>} />
              <Route path="/student" element={<ProtectedRoute allow={["student"]}><StudentDashboard /></ProtectedRoute>} />
              <Route path="/students" element={<ProtectedRoute allow={["admin", "teacher"]}><Students /></ProtectedRoute>} />
              <Route path="/students/register" element={<ProtectedRoute allow={["admin", "teacher"]}><StudentRegister /></ProtectedRoute>} />
              <Route path="/teachers" element={<ProtectedRoute allow={["admin"]}><Teachers /></ProtectedRoute>} />
              <Route path="/subjects" element={<ProtectedRoute allow={["admin", "teacher"]}><Subjects /></ProtectedRoute>} />
              <Route path="/attendance" element={<ProtectedRoute><Attendance /></ProtectedRoute>} />
              <Route path="/reports" element={<ProtectedRoute allow={["admin", "teacher"]}><Reports /></ProtectedRoute>} />
              <Route path="/session" element={<ProtectedRoute allow={["teacher", "admin"]}><AttendanceSession /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
