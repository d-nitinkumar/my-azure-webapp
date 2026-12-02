import { type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setBaseUrl } from "./api-client";
import { ErrorBoundary } from "./components/error-boundary";
import { Shell } from "./components/shell";
import { Toaster } from "./components/ui/toaster";
import { TooltipProvider } from "./components/ui/tooltip";
import { AuthProvider } from "./authentication/auth-context";
import {
  AccessDeniedPage,
  AuthenticatedHomeRoute,
  HomeRoute,
  RegistrationResponsePage,
  RegistrationStatusPage,
  RoleRouteGate,
  SignInRedirect,
} from "./authentication/pages/auth-pages";
import NotFound from "./pages/not-found";
import DashboardPage from "./pages/dashboard";
import DirectoryPage from "./pages/directory";
import EventsPage from "./pages/events";
import JobDetailPage from "./pages/job-detail";
import JobsPage from "./pages/jobs";
import ProfilePage from "./pages/profile";
import ApplicationsPage from "./pages/applications";
import RegistrationDetailPage from "./pages/registration-detail";
import OpportunitiesManagementPage from "./pages/opportunities-management";
import { Redirect, Route, Switch, useLocation, Router as WouterRouter } from "wouter";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

if (import.meta.env.PROD) {
  if (!apiBaseUrl) {
    throw new Error("Missing VITE_API_BASE_URL for the production API server.");
  }

  let apiUrl: URL;
  try {
    apiUrl = new URL(apiBaseUrl);
  } catch {
    throw new Error("VITE_API_BASE_URL must be an API origin such as https://api.example.com.");
  }

  if (
    apiUrl.protocol !== "https:" ||
    apiUrl.pathname !== "/" ||
    apiUrl.search ||
    apiUrl.hash ||
    apiUrl.username ||
    apiUrl.password
  ) {
    throw new Error("VITE_API_BASE_URL must be an HTTPS origin without a path or credentials.");
  }
  setBaseUrl(apiUrl.origin);
} else {
  setBaseUrl(null);
}

function RegistrationRoute() {
  return <Redirect to="/?registration=1" replace />;
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={HomeRoute} />
        <Route path="/continue" component={AuthenticatedHomeRoute} />
        <Route path="/sign-in" component={SignInRedirect} />
        <Route path="/sign-up" component={RegistrationRoute} />
        <Route path="/registration" component={RegistrationRoute} />
        <Route path="/registration/form" component={RegistrationRoute} />
        <Route path="/registration-response" component={RegistrationResponsePage} />
        <Route path="/registration-status" component={RegistrationStatusPage} />
        <Route path="/access-denied" component={AccessDeniedPage} />
        <Route path="/admin/registrations">
          <RoleRouteGate allowedRoles={["SUPER_ADMIN", "ADMIN", "REVIEWER"]}>
            <Shell><ApplicationsPage /></Shell>
          </RoleRouteGate>
        </Route>
        <Route path="/admin/registrations/:id">
          <RoleRouteGate allowedRoles={["SUPER_ADMIN", "ADMIN", "REVIEWER"]}>
            <Shell><RegistrationDetailPage /></Shell>
          </RoleRouteGate>
        </Route>
        <Route path="/admin/opportunities">
          <RoleRouteGate allowedRoles={["SUPER_ADMIN", "ADMIN"]}>
            <Shell><OpportunitiesManagementPage /></Shell>
          </RoleRouteGate>
        </Route>
        <Route path="/dashboard">
          <RoleRouteGate allowedRoles={["STUDENT", "SUPER_ADMIN", "ADMIN", "OPERATOR", "REVIEWER", "SUPPORT"]}>
            <Shell><DashboardPage /></Shell>
          </RoleRouteGate>
        </Route>
        <Route path="/profile">
          <RoleRouteGate allowedRoles={["STUDENT", "SUPER_ADMIN", "ADMIN", "OPERATOR", "REVIEWER", "SUPPORT"]}>
            <Shell><ProfilePage /></Shell>
          </RoleRouteGate>
        </Route>
        <Route path="/directory">
          <RoleRouteGate allowedRoles={["STUDENT", "SUPER_ADMIN", "ADMIN", "SUPPORT"]}>
            <Shell><DirectoryPage /></Shell>
          </RoleRouteGate>
        </Route>
        <Route path="/events">
          <RoleRouteGate allowedRoles={["STUDENT", "SUPER_ADMIN", "ADMIN", "OPERATOR"]}>
            <Shell><EventsPage /></Shell>
          </RoleRouteGate>
        </Route>
        <Route path="/jobs/saved">
          <RoleRouteGate allowedRoles={["STUDENT", "SUPER_ADMIN", "ADMIN"]}>
            <Shell><JobsPage /></Shell>
          </RoleRouteGate>
        </Route>
        <Route path="/jobs">
          <RoleRouteGate allowedRoles={["STUDENT", "SUPER_ADMIN", "ADMIN"]}>
            <Shell><JobsPage /></Shell>
          </RoleRouteGate>
        </Route>
        <Route path="/jobs/:id">
          <RoleRouteGate allowedRoles={["STUDENT", "SUPER_ADMIN", "ADMIN"]}>
            <Shell>
              <JobsPage />
              <JobDetailPage />
            </Shell>
          </RoleRouteGate>
        </Route>
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function RoutedToaster() {
  const [location] = useLocation();
  const isOpportunityManagement = location.split("?")[0] === "/admin/opportunities";
  return <Toaster position={isOpportunityManagement ? "top-right" : "bottom-right"} />;
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <Router />
            <RoutedToaster />
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </WouterRouter>
  );
}

export default App;
