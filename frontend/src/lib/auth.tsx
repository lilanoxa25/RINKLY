import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { MeResponse, Role } from "@/types";

interface AuthContextValue {
  me: MeResponse | undefined;
  isLoading: boolean;
  isAuthenticated: boolean;
  role: Role | null;
  hasRole: (...roles: Role[]) => boolean;
  isStaff: boolean;
  login: (payload: { email: string; password: string }) => Promise<MeResponse>;
  register: (payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    clubName: string;
    city?: string;
  }) => Promise<MeResponse>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchMe(): Promise<MeResponse> {
  return api<MeResponse>("/auth/me");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["me"],
    queryFn: fetchMe,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const login = useCallback(
    async (payload: { email: string; password: string }) => {
      await api("/auth/login", { method: "POST", body: payload });
      const me = await queryClient.fetchQuery({ queryKey: ["me"], queryFn: fetchMe });
      return me;
    },
    [queryClient],
  );

  const register = useCallback(
    async (payload: {
      firstName: string;
      lastName: string;
      email: string;
      password: string;
      clubName: string;
      city?: string;
    }) => {
      await api("/auth/register", { method: "POST", body: payload });
      const me = await queryClient.fetchQuery({ queryKey: ["me"], queryFn: fetchMe });
      return me;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      queryClient.removeQueries();
    }
  }, [queryClient]);

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["me"] });
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(() => {
    const role = query.data?.membership.role ?? null;
    return {
      me: query.data,
      isLoading: query.isLoading,
      isAuthenticated: Boolean(query.data),
      role,
      hasRole: (...roles: Role[]) => (role ? role === "OWNER" || roles.includes(role) : false),
      isStaff: role ? role !== "PLAYER" : false,
      login,
      register,
      logout,
      refresh,
    };
  }, [query.data, query.isLoading, login, register, logout, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth должен использоваться внутри AuthProvider");
  return context;
}
