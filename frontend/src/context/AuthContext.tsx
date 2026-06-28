"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { apiRequest } from "@/utils/api";

interface User {
  username: string;
  account_id: string;
  role: string;
  email: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Check local storage for existing session
    const storedToken = localStorage.getItem("route53_token");
    if (storedToken) {
      setToken(storedToken);
      // Fetch user profile from backend
      apiRequest("/api/auth/me")
        .then((userData) => {
          setUser(userData);
        })
        .catch(() => {
          // Token expired or invalid
          localStorage.removeItem("route53_token");
          setToken(null);
          setUser(null);
          if (pathname !== "/login") {
            router.push("/login");
          }
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      setLoading(false);
      if (pathname !== "/login") {
        router.push("/login");
      }
    }
  }, [pathname, router]);

  const login = async (username: string, password: string) => {
    try {
      const data = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      
      localStorage.setItem("route53_token", data.token);
      setToken(data.token);
      
      // Fetch user data
      const userData = await apiRequest("/api/auth/me");
      setUser(userData);
      
      router.push("/hosted-zones");
    } catch (err: any) {
      throw new Error(err.message || "Failed to log in");
    }
  };

  const logout = () => {
    localStorage.removeItem("route53_token");
    setToken(null);
    setUser(null);
    router.push("/login");
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
