"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import ConsoleLayout from "@/components/ConsoleLayout";
import { apiRequest } from "@/utils/api";
import { 
  Globe, 
  Layers, 
  Activity, 
  Server, 
  Shield, 
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Info,
  Plus
} from "lucide-react";

export default function DashboardPage() {
  const [zoneCount, setZoneCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest("/api/hosted-zones?page=1&page_size=1")
      .then((data) => {
        setZoneCount(data.total);
      })
      .catch(() => {
        setZoneCount(0);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <ConsoleLayout>
      {/* Breadcrumbs */}
      <div className="text-[12px] text-gray-500 font-medium flex items-center space-x-1">
        <span className="hover:underline cursor-pointer">Route 53</span>
        <ChevronRight className="h-3 w-3" />
        <span className="text-gray-900 font-semibold">Dashboard</span>
      </div>

      {/* Header */}
      <div className="mt-2">
        <h1 className="text-xl font-bold text-gray-900 md:text-2xl">Route 53 Dashboard</h1>
        <p className="text-xs text-gray-500 mt-0.5">
          DNS management, traffic routing, and availability monitoring for your applications.
        </p>
      </div>

      {/* Main Grid Layout */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
        
        {/* Left 2 Columns: Metrics & Details */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Welcome Alert */}
          <div className="rounded border border-blue-200 bg-blue-50 p-4 text-blue-800 flex items-start space-x-3">
            <Info className="h-5 w-5 shrink-0 mt-0.5 text-blue-600" />
            <div>
              <p className="font-bold text-sm text-blue-900">Welcome to AWS Route 53 Clone</p>
              <p className="mt-1 text-[11px] leading-relaxed">
                Replicate your local domains and records inside Hosted Zones. You can import zone files, export configs, and manage complex routing configurations. Use the sidebar to navigate the clone features.
              </p>
            </div>
          </div>

          {/* Core Services Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            
            {/* Card 1: Hosted Zones */}
            <div className="bg-white border border-[#eaeded] rounded p-5 flex flex-col justify-between hover:shadow-sm transition">
              <div>
                <div className="flex items-center justify-between text-gray-500 font-semibold mb-2">
                  <span>Hosted zones</span>
                  <Globe className="h-4.5 w-4.5 text-blue-600" />
                </div>
                <div className="text-3xl font-black text-gray-900">
                  {loading ? "..." : zoneCount}
                </div>
              </div>
              <div className="mt-4 border-t border-gray-100 pt-3">
                <Link 
                  href="/hosted-zones" 
                  className="font-bold text-[#0066cc] hover:underline flex items-center"
                >
                  <span>Manage hosted zones</span>
                  <ChevronRight className="h-3 w-3 ml-0.5" />
                </Link>
              </div>
            </div>

            {/* Card 2: Health Checks (Mocked) */}
            <div className="bg-white border border-[#eaeded] rounded p-5 flex flex-col justify-between hover:shadow-sm transition">
              <div>
                <div className="flex items-center justify-between text-gray-500 font-semibold mb-2">
                  <span>Health checks</span>
                  <Activity className="h-4.5 w-4.5 text-green-600" />
                </div>
                <div className="text-3xl font-black text-gray-900">
                  0
                </div>
              </div>
              <div className="mt-4 border-t border-gray-100 pt-3">
                <Link 
                  href="/health-checks" 
                  className="font-bold text-[#0066cc] hover:underline flex items-center"
                >
                  <span>Configure health checks</span>
                  <ChevronRight className="h-3 w-3 ml-0.5" />
                </Link>
              </div>
            </div>

            {/* Card 3: Traffic Policies (Mocked) */}
            <div className="bg-white border border-[#eaeded] rounded p-5 flex flex-col justify-between hover:shadow-sm transition">
              <div>
                <div className="flex items-center justify-between text-gray-500 font-semibold mb-2">
                  <span>Traffic policies</span>
                  <Layers className="h-4.5 w-4.5 text-purple-600" />
                </div>
                <div className="text-3xl font-black text-gray-900">
                  0
                </div>
              </div>
              <div className="mt-4 border-t border-gray-100 pt-3">
                <Link 
                  href="/traffic-policies" 
                  className="font-bold text-[#0066cc] hover:underline flex items-center"
                >
                  <span>Create policies</span>
                  <ChevronRight className="h-3 w-3 ml-0.5" />
                </Link>
              </div>
            </div>

          </div>

          {/* Quick Operations panel */}
          <div className="bg-white border border-[#eaeded] rounded p-5">
            <h2 className="text-sm font-bold text-gray-900 mb-3">Quick Actions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Link 
                href="/hosted-zones" 
                className="flex items-center p-3 border border-gray-200 rounded hover:border-[#ec7211] transition bg-slate-50/50 hover:bg-slate-50"
              >
                <div className="h-8 w-8 bg-[#ec7211]/10 rounded flex items-center justify-center mr-3 text-[#ec7211]">
                  <Plus className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-bold text-gray-800">Create a Hosted Zone</p>
                  <p className="text-[10px] text-gray-400">Map records for domains and subdomains</p>
                </div>
              </Link>
              
              <Link 
                href="/health-checks" 
                className="flex items-center p-3 border border-gray-200 rounded hover:border-[#ec7211] transition bg-slate-50/50 hover:bg-slate-50"
              >
                <div className="h-8 w-8 bg-green-100 rounded flex items-center justify-center mr-3 text-green-700">
                  <Activity className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-bold text-gray-800">Create a Health Check</p>
                  <p className="text-[10px] text-gray-400">Monitor web endpoints and servers</p>
                </div>
              </Link>
            </div>
          </div>
        </div>

        {/* Right 1 Column: Learning Resources */}
        <div className="space-y-6">
          <div className="bg-white border border-[#eaeded] rounded p-5">
            <h2 className="text-sm font-bold text-gray-900 mb-3">Route 53 Resources</h2>
            <div className="space-y-3.5 text-gray-600 leading-relaxed">
              <div>
                <a href="#" className="font-semibold text-[#0066cc] hover:underline flex items-center">
                  <span>DNS Routing Policies</span>
                  <ExternalLink className="h-3 w-3 ml-1" />
                </a>
                <p className="mt-0.5 text-[11px]">Learn about simple, failover, and weighted routing strategies in Route 53.</p>
              </div>
              <div className="border-t border-gray-100 pt-3">
                <a href="#" className="font-semibold text-[#0066cc] hover:underline flex items-center">
                  <span>Importing DNS Zone Files</span>
                  <ExternalLink className="h-3 w-3 ml-1" />
                </a>
                <p className="mt-0.5 text-[11px]">How to structure BIND configurations to import DNS records easily.</p>
              </div>
              <div className="border-t border-gray-100 pt-3">
                <a href="#" className="font-semibold text-[#0066cc] hover:underline flex items-center">
                  <span>Route 53 Resolver</span>
                  <ExternalLink className="h-3 w-3 ml-1" />
                </a>
                <p className="mt-0.5 text-[11px]">Resolve DNS queries between your VPC and on-premises networks.</p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </ConsoleLayout>
  );
}
