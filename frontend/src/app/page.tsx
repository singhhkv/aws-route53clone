"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function Home() {
  const { token, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (token) {
        router.push("/hosted-zones");
      } else {
        router.push("/login");
      }
    }
  }, [token, loading, router]);

  return (
    <div className="flex h-screen items-center justify-center bg-gray-50 text-gray-500 font-medium">
      <div className="text-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#ec7211] border-t-transparent mx-auto"></div>
        <p className="mt-4 text-sm">Navigating to AWS Console...</p>
      </div>
    </div>
  );
}
