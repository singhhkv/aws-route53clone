"use client";

import React from "react";
import ConsoleLayout from "@/components/ConsoleLayout";
import { Server, ChevronRight, Clock } from "lucide-react";

export default function ResolverPage() {
  return (
    <ConsoleLayout>
      {/* Breadcrumbs */}
      <div className="text-[12px] text-gray-500 font-medium flex items-center space-x-1">
        <span className="hover:underline cursor-pointer">Route 53</span>
        <ChevronRight className="h-3 w-3" />
        <span className="text-gray-900 font-semibold">Resolver</span>
      </div>

      {/* Header */}
      <div className="mt-2">
        <h1 className="text-xl font-bold text-gray-900 md:text-2xl">Resolver</h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Configure inbound and outbound endpoints to resolve recursive DNS queries between VPCs and local networks.
        </p>
      </div>

      {/* Coming Soon Card */}
      <div className="mt-8 bg-white border border-[#eaeded] rounded-lg p-10 flex flex-col items-center justify-center text-center shadow-sm">
        <div className="h-14 w-14 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 mb-4 border border-blue-100">
          <Server className="h-7 w-7" />
        </div>
        <h2 className="text-base font-bold text-gray-900">Route 53 Resolver is Coming Soon</h2>
        <p className="mt-2 text-xs text-gray-500 max-w-md leading-relaxed">
          Hybrid cloud name resolution endpoints are coming soon. This feature will let you forward DNS rules inside private subnets to custom endpoints.
        </p>
        <div className="mt-6 flex items-center space-x-2 text-[11px] text-[#ff9900] bg-orange-50 border border-orange-200 px-3 py-1.5 rounded-full font-semibold">
          <Clock className="h-3.5 w-3.5" />
          <span>Status: Under Active Development</span>
        </div>
      </div>
    </ConsoleLayout>
  );
}
