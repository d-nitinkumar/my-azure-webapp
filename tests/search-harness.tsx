import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { useState } from "react";
import { DashboardPage, DirectoryPage, EventsPage, JobsPage, ProfilePage } from "../src/pages/portal-pages";
import { AuthProvider, useAuth } from "../src/authentication/auth-context";
import { RoleRouteGate } from "../src/authentication/pages/auth-pages";
import "../src/index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: 0,
    },
  },
});

function SearchHarness() {
  const [page, setPage] = useState<"directory" | "events" | "jobs" | "dashboard" | "profile">("directory");
  const { refresh } = useAuth();

  return (
    <>
      <nav className="fixed right-4 top-4 z-50 flex flex-wrap gap-2 rounded-xl border border-border bg-card p-2 shadow-md" aria-label="Portal test pages">
        <button type="button" onClick={() => setPage("directory")} data-testid="test-page-directory">Directory</button>
        <button type="button" onClick={() => setPage("events")} data-testid="test-page-events">Events</button>
        <button type="button" onClick={() => setPage("jobs")} data-testid="test-page-jobs">Opportunities</button>
        <button type="button" onClick={() => setPage("dashboard")} data-testid="test-page-dashboard">Dashboard</button>
        <button type="button" onClick={() => setPage("profile")} data-testid="test-page-profile">Profile</button>
        <button type="button" onClick={() => void refresh()} data-testid="test-refresh-auth">Refresh test identity</button>
      </nav>
      {page === "dashboard" ? (
        <RoleRouteGate allowedRoles={["STUDENT"]} authRecoveryPage="community"><DashboardPage /></RoleRouteGate>
      ) : page === "profile" ? (
        <RoleRouteGate allowedRoles={["STUDENT"]} authRecoveryPage="profile"><ProfilePage /></RoleRouteGate>
      ) : page === "directory" ? <DirectoryPage /> : page === "events" ? <EventsPage /> : <JobsPage />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <SearchHarness />
    </AuthProvider>
  </QueryClientProvider>,
);
