"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { Shield, AlertCircle } from "lucide-react";

export default function LoginPage() {
  const { login, token, loading } = useAuth();
  const router = useRouter();
  
  const [accountId, setAccountId] = useState("123456789012");
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // If already logged in, redirect
    if (token && !loading) {
      router.push("/hosted-zones");
    }
  }, [token, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      // Validate inputs
      if (accountId.length !== 12 || !/^\d+$/.test(accountId)) {
        throw new Error("AWS Account ID must be a 12-digit number.");
      }
      if (!username || !password) {
        throw new Error("Username and password are required.");
      }

      await login(username, password);
    } catch (err: any) {
      setError(err.message || "Failed to log in. Please check your credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#fafafa]">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#ec7211] border-t-transparent mx-auto"></div>
          <p className="mt-4 text-sm text-gray-500 font-medium">Loading AWS Console...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f2f3f3] text-[#16191f]">
      {/* Login Page Header */}
      <header className="flex h-14 items-center bg-[#232f3e] px-8 text-white">
        <div className="flex items-center space-x-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-[#ec7211] text-xs font-black text-black">
            aws
          </div>
          <span className="font-semibold text-[15px]">Management Console</span>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-[420px] space-y-6">
          
          {/* Main Card */}
          <div className="border border-gray-200 bg-white p-8 shadow-sm rounded">
            
            {/* Title */}
            <div className="mb-6">
              <h2 className="text-xl font-bold text-gray-900">Sign in as IAM user</h2>
              <p className="mt-1 text-xs text-gray-500">
                Sign in using your IAM user credentials.
              </p>
            </div>

            {/* Error message */}
            {error && (
              <div className="mb-5 flex items-start space-x-2.5 rounded border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <div>
                  <span className="font-bold">Authentication failed:</span> {error}
                </div>
              </div>
            )}

            {/* Form */}
            <form className="space-y-4" onSubmit={handleSubmit}>
              
              {/* Account ID */}
              <div>
                <label className="block text-xs font-bold text-gray-700" htmlFor="accountId">
                  Account ID (12-digit)
                </label>
                <input
                  id="accountId"
                  type="text"
                  maxLength={12}
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="mt-1 block h-9 w-full rounded border border-[#aab7b8] px-3 text-sm focus:border-[#ec7211] focus:outline-none focus:ring-1 focus:ring-[#ec7211]"
                  required
                />
              </div>

              {/* IAM Username */}
              <div>
                <label className="block text-xs font-bold text-gray-700" htmlFor="username">
                  IAM user name
                </label>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. admin"
                  className="mt-1 block h-9 w-full rounded border border-[#aab7b8] px-3 text-sm focus:border-[#ec7211] focus:outline-none focus:ring-1 focus:ring-[#ec7211]"
                  required
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-bold text-gray-700" htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 block h-9 w-full rounded border border-[#aab7b8] px-3 text-sm focus:border-[#ec7211] focus:outline-none focus:ring-1 focus:ring-[#ec7211]"
                  required
                />
              </div>

              {/* Tips banner */}
              <div className="rounded bg-orange-50 border border-orange-200 p-2.5 text-[11px] text-gray-600">
                <p className="font-semibold text-orange-800">Quick Dev Credentials:</p>
                <p>Username: <code className="font-bold text-gray-800 bg-orange-100/80 px-1 rounded">admin</code> | Password: <code className="font-bold text-gray-800 bg-orange-100/80 px-1 rounded">admin</code></p>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-9 w-full items-center justify-center rounded bg-[#ec7211] font-semibold text-sm text-white hover:bg-[#dd650b] active:bg-[#c95908] focus:outline-none transition disabled:opacity-50"
                >
                  {submitting ? "Signing in..." : "Sign In"}
                </button>
              </div>
            </form>
          </div>

          {/* Footer Text inside form panel */}
          <div className="text-center text-xs text-gray-500">
            <p>AWS Accounts and IAM credentials are simulated for Route53 clone.</p>
            <div className="mt-2 flex justify-center space-x-3">
              <span className="hover:underline cursor-pointer">Terms of Use</span>
              <span>|</span>
              <span className="hover:underline cursor-pointer">Privacy Policy</span>
            </div>
          </div>

        </div>
      </div>
      
      {/* Footer */}
      <footer className="mt-auto border-t border-gray-300 bg-white py-4 text-center text-xs text-gray-500">
        <span>© 2026, Amazon Web Services, Inc. or its affiliates. All rights reserved.</span>
      </footer>
    </div>
  );
}
