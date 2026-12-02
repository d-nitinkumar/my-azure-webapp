import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import EventsPage from "../../src/pages/events";
import { AuthProvider } from "../../src/authentication/auth-context";
import "../../src/index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: 0,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <EventsPage />
    </AuthProvider>
  </QueryClientProvider>,
);
