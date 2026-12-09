import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { RinklyMark } from "@/components/brand/logo";
import { AppShell } from "@/components/layout/app-shell";
import { useAuth } from "@/lib/auth";
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from "@/pages/auth";
import { DashboardPage } from "@/pages/dashboard";
import { PulsePage } from "@/pages/pulse";
import { SmartIcePage } from "@/pages/smart-ice";
import { TeamsPage } from "@/pages/teams";
import { PlayersPage } from "@/pages/players";
import { PlayerDnaPage } from "@/pages/player-dna";
import { CoachesPage } from "@/pages/coaches";
import { SchedulePage } from "@/pages/schedule";
import { MatchesPage } from "@/pages/matches";
import { StatsPage } from "@/pages/stats";
import { AttendancePage } from "@/pages/attendance";
import { FinancePage } from "@/pages/finance";
import { ReportsPage } from "@/pages/reports";
import { SettingsPage } from "@/pages/settings";
import { ProfilePage } from "@/pages/profile";
import { NotFoundPage } from "@/pages/not-found";

function Splash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
      <RinklyMark className="size-10 animate-pulse text-primary" />
      <p className="text-[11px] uppercase tracking-[0.22em] text-ink-dim">Загрузка RINKLY…</p>
    </div>
  );
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <Splash />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <Splash />;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <RegisterPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/reset-password"
        element={
          <PublicOnlyRoute>
            <ResetPasswordPage />
          </PublicOnlyRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="pulse" element={<PulsePage />} />
        <Route path="smart-ice" element={<SmartIcePage />} />
        <Route path="teams" element={<TeamsPage />} />
        <Route path="players" element={<PlayersPage />} />
        <Route path="players/:id" element={<PlayerDnaPage />} />
        <Route path="coaches" element={<CoachesPage />} />
        <Route path="schedule" element={<SchedulePage />} />
        <Route path="matches" element={<MatchesPage />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="finance" element={<FinancePage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
