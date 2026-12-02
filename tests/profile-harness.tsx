import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { useState } from "react";
import { AuthProvider, useAuth } from "../src/authentication/auth-context";
import ProfilePage from "../src/pages/profile";
import { Shell } from "../src/components/shell";
import DashboardPage from "../src/pages/dashboard";
import "../src/index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: 0,
    },
  },
});

function ProfileTestPage() {
  const { refresh } = useAuth();
  const [showDashboard, setShowDashboard] = useState(false);
  return (
    <>
      <button type="button" onClick={() => void refresh()} data-testid="test-refresh-auth">
        Refresh test identity
      </button>
      <button type="button" onClick={() => setShowDashboard(true)} data-testid="test-show-dashboard">
        Show dashboard
      </button>
      <Shell>{showDashboard ? <DashboardPage /> : <ProfilePage />}</Shell>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <ProfileTestPage />
    </AuthProvider>
  </QueryClientProvider>,
);
