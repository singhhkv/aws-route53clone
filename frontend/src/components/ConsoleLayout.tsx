"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  Globe,
  Layers,
  Activity,
  Server,
  Shield,
  FileText,
  Search,
  LogOut,
  Bell,
  Menu,
  ChevronDown,
  HelpCircle,
  Settings,
  Grid,
  User,
  Sun,
  Moon
} from "lucide-react";

interface SidebarItem {
  name: string;
  href: string;
  icon: React.ComponentType<any>;
  comingSoon?: boolean;
}

const sidebarItems: SidebarItem[] = [
  { name: "Dashboard", href: "/dashboard", icon: Grid },
  { name: "Hosted zones", href: "/hosted-zones", icon: Globe },
  { name: "Traffic policies", href: "/traffic-policies", icon: Layers, comingSoon: true },
  { name: "Health checks", href: "/health-checks", icon: Activity, comingSoon: true },
  { name: "Resolver", href: "/resolver", icon: Server, comingSoon: true },
  { name: "Profiles", href: "/profiles", icon: Shield, comingSoon: true },
  { name: "DNS Firewall", href: "/dns-firewall", icon: Shield, comingSoon: true },
  { name: "Registered domains", href: "/registered-domains", icon: FileText, comingSoon: true },
];

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [regionDropdownOpen, setRegionDropdownOpen] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState("Global");
  const [bellDropdownOpen, setBellDropdownOpen] = useState(false);
  const [settingsDropdownOpen, setSettingsDropdownOpen] = useState(false);
  const [helpDropdownOpen, setHelpDropdownOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const toggleDarkMode = (e: React.MouseEvent) => {
    e.stopPropagation();
    const isDark = !darkMode;
    setDarkMode(isDark);
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const closeAllExcept = (openSetter?: (val: boolean) => void) => {
    setProfileDropdownOpen(false);
    setRegionDropdownOpen(false);
    setBellDropdownOpen(false);
    setSettingsDropdownOpen(false);
    setHelpDropdownOpen(false);
    if (openSetter) {
      openSetter(true);
    }
  };

  // If loading or not logged in, we shouldn't show the layout (AuthContext handles redirect)
  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 text-gray-500">
        Loading Console...
      </div>
    );
  }

  return (
    <div 
      className="flex min-h-screen flex-col bg-[#f2f3f3] font-sans antialiased text-gray-800"
      onClick={() => closeAllExcept()}
    >
      {/* Top AWS Header */}
      <header className="sticky top-0 z-40 flex h-12 w-full items-center justify-between bg-[#232f3e] px-4 text-white select-none">
        {/* Left Side: Logo & Service Name */}
        <div className="flex items-center space-x-4">
          <Link href="/hosted-zones" className="flex items-center space-x-2">
            {/* Orange AWS square */}
            <div className="flex h-7 w-7 items-center justify-center rounded bg-[#ec7211] text-xs font-black text-black">
              aws
            </div>
            <span className="font-semibold text-[15px] hover:text-[#ff9900] transition">
              Route 53
            </span>
          </Link>
          <span className="hidden text-xs text-gray-400 sm:inline">Console</span>
        </div>

        {/* Center: Search Box */}
        <div className="mx-4 hidden max-w-lg flex-1 md:block">
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              placeholder="Search for services, features, marketplace products, and docs"
              className="h-8 w-full rounded border border-[#545b64] bg-[#161b22] pl-10 pr-4 text-sm text-gray-200 placeholder-gray-400 outline-none focus:border-[#ec7211] focus:bg-[#1f262f] focus:ring-1 focus:ring-[#ec7211]"
            />
          </div>
        </div>

        {/* Right Side: Region, Bell, Profile, SignOut */}
        <div className="flex items-center space-x-4 text-[13px] font-medium">
          {/* Region Indicator - Global */}
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (regionDropdownOpen) {
                  closeAllExcept();
                } else {
                  closeAllExcept(setRegionDropdownOpen);
                }
              }}
              className="flex items-center space-x-1 text-gray-300 hover:text-white cursor-pointer px-2 py-1 rounded bg-[#2a3846] focus:outline-none"
            >
              <Globe className="h-3.5 w-3.5 text-[#ff9900]" />
              <span>{selectedRegion}</span>
              <ChevronDown className="h-3 w-3 text-gray-400" />
            </button>

            {regionDropdownOpen && (
              <div 
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 mt-1.5 w-56 rounded border border-gray-200 bg-white py-1 shadow-lg text-gray-800 z-50 text-[12px]"
              >
                <div className="border-b border-gray-100 px-3 py-1.5 font-bold text-gray-900 bg-gray-50/50">
                  Select Console Region
                </div>
                {["Global", "US East (N. Virginia)", "US West (Oregon)", "Europe (Ireland)", "Asia Pacific (Tokyo)"].map((reg) => (
                  <button
                    key={reg}
                    onClick={() => {
                      setSelectedRegion(reg);
                      closeAllExcept();
                    }}
                    className={`flex w-full items-center px-4 py-2 text-left hover:bg-gray-50 ${
                      selectedRegion === reg ? "font-bold text-[#ec7211]" : "text-gray-700"
                    }`}
                  >
                    {reg}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bell Notifications */}
          <div className="relative flex items-center">
            <button 
              onClick={(e) => {
                e.stopPropagation();
                if (bellDropdownOpen) {
                  closeAllExcept();
                } else {
                  closeAllExcept(setBellDropdownOpen);
                }
              }}
              className="text-gray-300 hover:text-white p-1 focus:outline-none"
            >
              <Bell className="h-4 w-4" />
            </button>

            {bellDropdownOpen && (
              <div 
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 mt-1.5 w-64 rounded border border-gray-200 bg-white p-3 shadow-lg text-gray-800 z-50 text-[11px]"
              >
                <p className="font-bold text-gray-900 border-b border-gray-100 pb-1.5 text-[12px]">Notifications</p>
                <div className="py-2 space-y-2 max-h-48 overflow-y-auto">
                  <div className="border-b border-gray-50 pb-1.5">
                    <p className="font-semibold text-gray-850">Hosted zone created</p>
                    <p className="text-gray-500 mt-0.5">Mock database initialized and default SOA/NS inserted successfully.</p>
                  </div>
                  <div className="border-b border-gray-50 pb-1.5">
                    <p className="font-semibold text-gray-850">Session status</p>
                    <p className="text-gray-500 mt-0.5">Logged in as admin (assigned role: AdministratorAccess).</p>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-400">No new alerts</p>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          {/* Settings Gear */}
          <div className="relative flex items-center">
            <button 
              onClick={(e) => {
                e.stopPropagation();
                if (settingsDropdownOpen) {
                  closeAllExcept();
                } else {
                  closeAllExcept(setSettingsDropdownOpen);
                }
              }}
              className="text-gray-300 hover:text-white p-1 focus:outline-none"
            >
              <Settings className="h-4 w-4" />
            </button>

            {settingsDropdownOpen && (
              <div 
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 mt-1.5 w-56 rounded border border-gray-200 bg-white p-3 shadow-lg text-gray-800 z-50 text-[11px]"
              >
                <p className="font-bold text-gray-900 border-b border-gray-100 pb-1.5 text-[12px]">Preferences</p>
                <div className="py-2 space-y-3">
                  <div>
                    <label className="block text-gray-500 font-semibold mb-1">Display Density</label>
                    <select className="w-full bg-white border border-gray-200 rounded p-1 text-[11px] focus:outline-none">
                      <option>Comfortable (Default)</option>
                      <option>Compact</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-500 font-semibold mb-1">Language</label>
                    <select className="w-full bg-white border border-gray-200 rounded p-1 text-[11px] focus:outline-none">
                      <option>English (US)</option>
                      <option>English (UK)</option>
                      <option>Deutsch</option>
                      <option>日本語</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Help Circle */}
          <div className="relative flex items-center">
            <button 
              onClick={(e) => {
                e.stopPropagation();
                if (helpDropdownOpen) {
                  closeAllExcept();
                } else {
                  closeAllExcept(setHelpDropdownOpen);
                }
              }}
              className="text-gray-300 hover:text-white p-1 focus:outline-none"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {helpDropdownOpen && (
              <div 
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 mt-1.5 w-60 rounded border border-gray-200 bg-white p-3.5 shadow-lg text-gray-800 z-50 text-[11px]"
              >
                <p className="font-bold text-gray-900 border-b border-gray-100 pb-1.5 text-[12px]">Documentation & Support</p>
                <div className="py-2 space-y-2.5">
                  <div>
                    <a href="https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/Welcome.html" target="_blank" rel="noreferrer" className="font-semibold text-[#0066cc] hover:underline block">
                      Route 53 Developer Guide ↗
                    </a>
                    <p className="text-gray-400 mt-0.5">Official documentation mapping setups, records, and configs.</p>
                  </div>
                  <div className="border-t border-gray-50 pt-2">
                    <a href="https://aws.amazon.com/route53/faqs/" target="_blank" rel="noreferrer" className="font-semibold text-[#0066cc] hover:underline block text-[11px]">
                      Frequently Asked Questions ↗
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Dark Mode Toggle */}
          <button
            onClick={toggleDarkMode}
            className="text-gray-300 hover:text-white p-1 focus:outline-none transition active:scale-95"
            title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {darkMode ? <Sun className="h-4 w-4 text-yellow-400" /> : <Moon className="h-4 w-4 text-gray-300" />}
          </button>

          {/* Profile Dropdown */}
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (profileDropdownOpen) {
                  closeAllExcept();
                } else {
                  closeAllExcept(setProfileDropdownOpen);
                }
              }}
              className="flex items-center space-x-1 hover:text-[#ff9900] py-1 px-2 rounded cursor-pointer transition focus:outline-none"
            >
              <User className="h-4 w-4 text-gray-400" />
              <span>{user.username} @ {user.account_id}</span>
              <ChevronDown className="h-3 w-3 text-gray-400" />
            </button>

            {profileDropdownOpen && (
              <div 
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 mt-1.5 w-64 rounded-md border border-gray-200 bg-white py-2 shadow-lg text-gray-800 z-50"
              >
                <div className="border-b border-gray-100 px-4 py-2">
                  <p className="font-bold text-gray-900">{user.username}</p>
                  <p className="text-xs text-gray-500">{user.email}</p>
                  <p className="mt-1 text-[11px] text-gray-400">Account: {user.account_id}</p>
                </div>
                <div className="px-4 py-2">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Assigned Role</p>
                  <p className="text-xs text-gray-700 bg-gray-100 px-2 py-1 rounded mt-1 font-mono">{user.role}</p>
                </div>
                <div className="border-t border-gray-100 mt-2">
                  <button
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      logout();
                    }}
                    className="flex w-full items-center px-4 py-2.5 text-left text-sm text-red-600 hover:bg-gray-50 hover:text-red-700 font-medium transition"
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main App Window */}
      <div className="flex flex-1">
        {/* Left Sidebar for Desktop */}
        <aside className="hidden w-64 border-r border-[#eaeded] bg-white text-[14px] text-[#545b64] md:block shrink-0">
          <div className="p-4 border-b border-[#eaeded]">
            <h2 className="font-bold text-gray-900 text-base">Route 53</h2>
          </div>
          <nav className="py-3 flex flex-col space-y-0.5">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center justify-between px-6 py-2.5 transition border-l-2 ${
                    isActive
                      ? "border-[#ec7211] bg-[#e8edf2] text-gray-900 font-semibold"
                      : "border-transparent text-[#545b64] hover:bg-[#fafafa] hover:text-gray-900"
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`h-4.5 w-4.5 ${isActive ? "text-[#ec7211]" : "text-gray-400"}`} />
                    <span>{item.name}</span>
                  </div>
                  {item.comingSoon && (
                    <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-500 uppercase">
                      Soon
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Panel Content Area */}
        <main className="flex-1 min-w-0 p-6 md:p-8">
          {children}
        </main>
      </div>

      {/* Footer */}
      <footer className="mt-auto border-t border-[#eaeded] bg-[#232f3e]/10 py-3 px-8 text-center text-xs text-gray-500">
        <span>© 2026, Amazon Web Services, Inc. or its affiliates. All rights reserved. (Mocked Clone)</span>
      </footer>
    </div>
  );
}
