import {
  getGetAuthMeQueryKey,
  useGetAuthMe,
  useLogoutAuthSession,
  type AuthMeResponse,
} from "../api-client";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";

type AuthContextValue = {
  user: AuthMeResponse | null;
  loading: boolean;
  hasError: boolean;
  errorStatus: number | null;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const authQuery = useGetAuthMe({
    query: {
      queryKey: getGetAuthMeQueryKey(),
      retry: false,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  });
  const logoutMutation = useLogoutAuthSession();
  const status =
    authQuery.error &&
    typeof authQuery.error === "object" &&
    "status" in authQuery.error
      ? Number((authQuery.error as { status?: unknown }).status)
      : null;

  const value: AuthContextValue = {
    user: authQuery.data ?? null,
    loading: authQuery.isLoading,
    hasError: authQuery.isError,
    errorStatus: Number.isFinite(status) ? status : null,
    signOut: async () => {
      const result = await logoutMutation.mutateAsync();
      queryClient.clear();
      window.location.replace(result?.providerLogoutUrl ?? "/");
    },
    refresh: async () => {
      await authQuery.refetch();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return context;
}

export const authMeQueryKey = getGetAuthMeQueryKey();
