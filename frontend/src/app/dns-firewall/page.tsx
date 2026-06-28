"use client";

import React from "react";
import ConsoleLayout from "@/components/ConsoleLayout";
import { Shield, ChevronRight, Clock } from "lucide-react";

export default function DNSFirewallPage() {
  return (
    <ConsoleLayout>
      {/* Breadcrumbs */}
      <div className="text-[12px] text-gray-500 font-medium flex items-center space-x-1">
        <span className="hover:underline cursor-pointer">Route 53</span>
        <ChevronRight className="h-3 w-3" />
        <span className="text-gray-900 font-semibold">DNS Firewall</span>
      </div>

      {/* Header */}
      <div className="mt-2">
        <h1 className="text-xl font-bold text-gray-900 md:text-2xl">DNS Firewall</h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Filter DNS queries for malicious domains and inspect output headers using AWS managed rule groups.
        </p>
      </div>

      {/* Coming Soon Card */}
      <div className="mt-8 bg-white border border-[#eaeded] rounded-lg p-10 flex flex-col items-center justify-center text-center shadow-sm">
        <div className="h-14 w-14 bg-red-50 rounded-full flex items-center justify-center text-red-600 mb-4 border border-red-100">
          <Shield className="h-7 w-7" />
        </div>
        <h2 className="text-base font-bold text-gray-900">DNS Firewall is Coming Soon</h2>
        <p className="mt-2 text-xs text-gray-500 max-w-md leading-relaxed">
          The threat detection and DNS query security rule engine interface is coming soon. Block outbound botnet domain lookups inside VPCs dynamically.
        </p>
        <div className="mt-6 flex items-center space-x-2 text-[11px] text-[#ff9900] bg-orange-50 border border-orange-200 px-3 py-1.5 rounded-full font-semibold">
          <Clock className="h-3.5 w-3.5" />
          <span>Status: Under Active Development</span>
        </div>
      </div>
    </ConsoleLayout>
  );
}
