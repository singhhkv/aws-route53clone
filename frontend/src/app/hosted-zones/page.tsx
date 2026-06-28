"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import ConsoleLayout from "@/components/ConsoleLayout";
import { apiRequest } from "@/utils/api";
import { 
  Plus, 
  Trash2, 
  Eye, 
  Search, 
  RefreshCw, 
  X, 
  AlertTriangle,
  Info,
  ChevronLeft,
  ChevronRight,
  Edit2
} from "lucide-react";

interface HostedZone {
  id: string;
  name: string;
  comment: string;
  type: "Public" | "Private";
  vpc_id: string | null;
  vpc_region: string | null;
  record_count: number;
  created_at: string;
  updated_at: string;
}

export default function HostedZonesPage() {
  // State variables
  const [zones, setZones] = useState<HostedZone[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Filters & Pagination
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  
  // Selection
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  
  // Modals
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  
  // Form States
  const [newZoneName, setNewZoneName] = useState("");
  const [newZoneComment, setNewZoneComment] = useState("");
  const [newZoneType, setNewZoneType] = useState<"Public" | "Private">("Public");
  const [newZoneVpcId, setNewZoneVpcId] = useState("");
  const [newZoneVpcRegion, setNewZoneVpcRegion] = useState("us-east-1");
  const [actionError, setActionError] = useState<string | null>(null);
  
  const [editComment, setEditComment] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  
  // Notification Toast
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Fetch hosted zones
  const fetchZones = async () => {
    setLoading(true);
    setError(null);
    try {
      const url = `/api/hosted-zones?page=${page}&page_size=${pageSize}` + 
                  (query ? `&query=${encodeURIComponent(query)}` : "") + 
                  (typeFilter ? `&type=${typeFilter}` : "");
      const data = await apiRequest(url);
      setZones(data.zones);
      setTotal(data.total);
      
      // Clear selection if selected zone is no longer present
      if (selectedZoneId && !data.zones.some((z: HostedZone) => z.id === selectedZoneId)) {
        setSelectedZoneId(null);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load hosted zones");
    } finally {
      setLoading(false);
    }
  };

  const getSelectedZone = () => {
    return zones.find((z) => z.id === selectedZoneId) || null;
  };

  useEffect(() => {
    fetchZones();
  }, [page, typeFilter]);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      setPage(1);
      fetchZones();
    }, 400);
    return () => clearTimeout(handler);
  }, [query]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput = activeEl && (
        activeEl.tagName === "INPUT" || 
        activeEl.tagName === "TEXTAREA" || 
        activeEl.tagName === "SELECT" ||
        activeEl.getAttribute("contenteditable") === "true"
      );
      if (isInput) {
        if (e.key === "Escape") {
          setCreateDrawerOpen(false);
          setEditModalOpen(false);
          setDeleteModalOpen(false);
        }
        return;
      }

      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setActionError(null);
        setCreateDrawerOpen(true);
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        const searchInput = document.getElementById("zone-filter-input");
        if (searchInput) searchInput.focus();
      } else if (e.key === "e" || e.key === "E") {
        const zone = getSelectedZone();
        if (zone) {
          e.preventDefault();
          setEditComment(zone.comment || "");
          setActionError(null);
          setEditModalOpen(true);
        }
      } else if (e.key === "Delete" || e.key === "Backspace") {
        const zone = getSelectedZone();
        if (zone) {
          e.preventDefault();
          setActionError(null);
          setDeleteConfirmText("");
          setDeleteModalOpen(true);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        setCreateDrawerOpen(false);
        setEditModalOpen(false);
        setDeleteModalOpen(false);
        setSelectedZoneId(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [zones, selectedZoneId]);

  // Trigger Notification Toast
  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Create Hosted Zone
  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setSubmitting(true);
    try {
      if (!newZoneName) {
        throw new Error("Hosted zone name is required.");
      }
      
      const payload: any = {
        name: newZoneName,
        comment: newZoneComment,
        type: newZoneType,
      };

      if (newZoneType === "Private") {
        if (!newZoneVpcId) {
          throw new Error("VPC ID is required for private hosted zones.");
        }
        payload.vpc_id = newZoneVpcId;
        payload.vpc_region = newZoneVpcRegion;
      }

      const created = await apiRequest("/api/hosted-zones", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      showToast(`Successfully created hosted zone for ${created.name}`);
      setCreateDrawerOpen(false);
      // Reset form
      setNewZoneName("");
      setNewZoneComment("");
      setNewZoneType("Public");
      setNewZoneVpcId("");
      setNewZoneVpcRegion("us-east-1");
      
      // Refresh list
      setPage(1);
      fetchZones();
    } catch (err: any) {
      setActionError(err.message || "Failed to create hosted zone");
    } finally {
      setSubmitting(false);
    }
  };

  // Edit Hosted Zone
  const handleEditZone = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setSubmitting(true);
    const selectedZone = getSelectedZone();
    if (!selectedZone) return;

    try {
      await apiRequest(`/api/hosted-zones/${selectedZone.id}`, {
        method: "PUT",
        body: JSON.stringify({ comment: editComment }),
      });

      showToast(`Successfully updated hosted zone ${selectedZone.name}`);
      setEditModalOpen(false);
      fetchZones();
    } catch (err: any) {
      setActionError(err.message || "Failed to update hosted zone");
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Hosted Zone
  const handleDeleteZone = async () => {
    setActionError(null);
    const selectedZone = getSelectedZone();
    if (!selectedZone) return;

    if (deleteConfirmText.toLowerCase() !== "delete") {
      setActionError("Please type 'delete' to confirm.");
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest(`/api/hosted-zones/${selectedZone.id}`, {
        method: "DELETE",
      });

      showToast(`Successfully deleted hosted zone ${selectedZone.name}`);
      setSelectedZoneId(null);
      setDeleteModalOpen(false);
      setDeleteConfirmText("");
      fetchZones();
    } catch (err: any) {
      setActionError(err.message || "Failed to delete hosted zone");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedZone = getSelectedZone();

  return (
    <ConsoleLayout>
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed right-5 top-16 z-50 flex items-center space-x-3 rounded border px-4 py-3 shadow-md transition ${
          toast.type === "success" 
            ? "border-green-200 bg-green-50 text-green-800" 
            : "border-red-200 bg-red-50 text-red-800"
        }`}>
          <Info className="h-4.5 w-4.5" />
          <span className="text-xs font-semibold">{toast.message}</span>
        </div>
      )}

      {/* Breadcrumbs */}
      <div className="text-[12px] text-gray-500 font-medium flex items-center space-x-1">
        <span className="hover:underline cursor-pointer">Route 53</span>
        <ChevronRight className="h-3 w-3" />
        <span className="text-gray-900 font-semibold">Hosted zones</span>
      </div>

      {/* Title */}
      <div className="mt-2 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 md:text-2xl">Hosted zones ({total})</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            A hosted zone is a container for records, which define how you want to route traffic.
          </p>
        </div>
        <button 
          onClick={fetchZones}
          className="flex h-8 w-8 items-center justify-center rounded border border-[#879596] bg-white text-gray-600 hover:bg-[#f2f3f3] transition active:bg-gray-200"
          title="Refresh hosted zones"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Action Buttons Panel */}
      <div className="mt-6 flex flex-wrap gap-2.5 items-center justify-between bg-white border border-[#eaeded] p-3 rounded-t">
        {/* Left Actions */}
        <div className="flex flex-wrap gap-2">
          {/* Create Button */}
          <button
            onClick={() => {
              setActionError(null);
              setCreateDrawerOpen(true);
            }}
            className="flex h-8 items-center space-x-1 rounded bg-[#ec7211] px-4 text-xs font-bold text-white hover:bg-[#dd650b] transition shadow-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create hosted zone</span>
          </button>

          {/* Details Button */}
          {selectedZoneId ? (
            <Link
              href={`/hosted-zones/${selectedZoneId}`}
              className="flex h-8 items-center space-x-1 rounded border border-[#879596] bg-white px-3.5 text-xs font-bold text-gray-700 hover:bg-gray-50 transition"
            >
              <Eye className="h-3.5 w-3.5 text-gray-500" />
              <span>View details</span>
            </Link>
          ) : (
            <button
              disabled
              className="flex h-8 items-center space-x-1 rounded border border-gray-200 bg-gray-50 px-3.5 text-xs font-bold text-gray-300 cursor-not-allowed"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>View details</span>
            </button>
          )}

          {/* Edit Button */}
          {selectedZoneId ? (
            <button
              onClick={() => {
                setEditComment(selectedZone?.comment || "");
                setActionError(null);
                setEditModalOpen(true);
              }}
              className="flex h-8 items-center space-x-1 rounded border border-[#879596] bg-white px-3.5 text-xs font-bold text-gray-700 hover:bg-gray-50 transition"
            >
              <Edit2 className="h-3.5 w-3.5 text-gray-500" />
              <span>Edit</span>
            </button>
          ) : (
            <button
              disabled
              className="flex h-8 items-center space-x-1 rounded border border-gray-200 bg-gray-50 px-3.5 text-xs font-bold text-gray-300 cursor-not-allowed"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
          )}

          {/* Delete Button */}
          {selectedZoneId ? (
            <button
              onClick={() => {
                setActionError(null);
                setDeleteConfirmText("");
                setDeleteModalOpen(true);
              }}
              className="flex h-8 items-center space-x-1 rounded border border-red-300 bg-white px-3.5 text-xs font-bold text-red-600 hover:bg-red-50 hover:border-red-400 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          ) : (
            <button
              disabled
              className="flex h-8 items-center space-x-1 rounded border border-gray-200 bg-gray-50 px-3.5 text-xs font-bold text-gray-300 cursor-not-allowed"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>

        {/* Right Search Filter */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <span className="hidden lg:inline text-[10px] text-gray-400 mr-2 bg-slate-100 py-1 px-1.5 rounded">
            ⌨ Shortcuts: <kbd className="font-mono bg-white border px-1 py-0.5 rounded text-gray-600 font-bold">N</kbd> Create, <kbd className="font-mono bg-white border px-1 py-0.5 rounded text-gray-600 font-bold">S</kbd> Search, <kbd className="font-mono bg-white border px-1 py-0.5 rounded text-gray-600 font-bold">E</kbd> Edit, <kbd className="font-mono bg-white border px-1 py-0.5 rounded text-gray-600 font-bold">Del</kbd> Delete
          </span>
          {/* Search Box */}
          <div className="relative flex-1 md:w-64">
            <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 text-gray-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              id="zone-filter-input"
              type="text"
              placeholder="Find hosted zones"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-8 w-full rounded border border-[#aab7b8] pl-9 pr-3 text-xs outline-none focus:border-[#ec7211] focus:ring-1 focus:ring-[#ec7211]"
            />
          </div>
          
          {/* Type Dropdown */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-8 rounded border border-[#aab7b8] px-2 text-xs text-gray-700 focus:border-[#ec7211] focus:outline-none"
          >
            <option value="">All Types</option>
            <option value="Public">Public</option>
            <option value="Private">Private</option>
          </select>
        </div>
      </div>

      {/* Grid / Table Content */}
      <div className="overflow-x-auto bg-white border-x border-b border-[#eaeded] rounded-b">
        <table className="w-full table-auto border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#eaeded] bg-[#f2f3f3] font-bold text-gray-700 select-none">
              <th className="px-4 py-3 w-10"></th>
              <th className="px-4 py-3 min-w-[200px]">Hosted zone name</th>
              <th className="px-4 py-3 w-40">Hosted zone ID</th>
              <th className="px-4 py-3 min-w-[250px]">Description</th>
              <th className="px-4 py-3 w-28">Type</th>
              <th className="px-4 py-3 w-28 text-center">Records</th>
              <th className="px-4 py-3 min-w-[200px]">Associated VPCs</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-16 text-center text-gray-400 font-medium">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#ec7211] border-t-transparent mx-auto mb-2"></div>
                  Loading hosted zones...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={7} className="px-4 py-16 text-center text-red-500 font-medium">
                  <AlertTriangle className="h-5 w-5 mx-auto mb-2 text-red-400" />
                  {error}
                </td>
              </tr>
            ) : zones.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-16 text-center text-gray-500 font-medium">
                  No hosted zones found. Create one to get started!
                </td>
              </tr>
            ) : (
              zones.map((zone) => {
                const isSelected = selectedZoneId === zone.id;
                return (
                  <tr
                    key={zone.id}
                    className={`border-b border-[#eaeded] transition cursor-pointer hover:bg-slate-50 ${
                      isSelected ? "bg-blue-50/50 hover:bg-blue-50" : ""
                    }`}
                    onClick={() => setSelectedZoneId(isSelected ? null : zone.id)}
                  >
                    <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => setSelectedZoneId(isSelected ? null : zone.id)}
                        className="h-3.5 w-3.5 rounded border-gray-300 text-[#ec7211] focus:ring-[#ec7211]"
                      />
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0066cc] hover:underline">
                      <Link href={`/hosted-zones/${zone.id}`} onClick={(e) => e.stopPropagation()}>
                        {zone.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-gray-600 select-all">{zone.id}</td>
                    <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{zone.comment || "-"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        zone.type === "Public" 
                          ? "bg-green-100 text-green-800" 
                          : "bg-purple-100 text-purple-800"
                      }`}>
                        {zone.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-gray-700">{zone.record_count}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {zone.type === "Private" && zone.vpc_id ? (
                        <div className="flex flex-col">
                          <span className="font-mono text-gray-800">{zone.vpc_id}</span>
                          <span className="text-[10px] text-gray-400">{zone.vpc_region}</span>
                        </div>
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Panel */}
      <div className="mt-3.5 flex items-center justify-between text-xs text-gray-500 px-2 select-none">
        <div>
          Showing <span className="font-bold text-gray-800">{(page - 1) * pageSize + 1}</span> to{" "}
          <span className="font-bold text-gray-800">
            {Math.min(page * pageSize, total)}
          </span>{" "}
          of <span className="font-bold text-gray-800">{total}</span> hosted zones
        </div>
        <div className="flex items-center space-x-1">
          <button
            disabled={page === 1 || loading}
            onClick={() => setPage(page - 1)}
            className="flex h-7 w-7 items-center justify-center rounded border border-[#879596] bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-3 font-semibold text-gray-800">Page {page}</span>
          <button
            disabled={page * pageSize >= total || loading}
            onClick={() => setPage(page + 1)}
            className="flex h-7 w-7 items-center justify-center rounded border border-[#879596] bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 1. CREATE DRAWER (Slide out from right side) */}
      {/* ======================================================== */}
      {createDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 transition-opacity">
          <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl p-6 overflow-y-auto animate-slide-in">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-base font-bold text-gray-900">Create hosted zone</h2>
              <button 
                onClick={() => setCreateDrawerOpen(false)} 
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Error Message */}
            {actionError && (
              <div className="my-4 flex items-start space-x-2.5 rounded border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleCreateZone} className="flex-1 mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1" htmlFor="domainName">
                  Domain name *
                </label>
                <input
                  id="domainName"
                  type="text"
                  placeholder="example.com"
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  className="h-9 w-full rounded border border-[#aab7b8] px-3 focus:border-[#ec7211] focus:outline-none"
                  required
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  The domain name that you want to route traffic to, e.g., example.com.
                </p>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1" htmlFor="domainComment">
                  Description
                </label>
                <textarea
                  id="domainComment"
                  rows={3}
                  placeholder="My public hosted zone"
                  value={newZoneComment}
                  onChange={(e) => setNewZoneComment(e.target.value)}
                  className="w-full rounded border border-[#aab7b8] p-2.5 focus:border-[#ec7211] focus:outline-none resize-none"
                />
              </div>

              {/* Type selection */}
              <div>
                <label className="block font-bold text-gray-700 mb-2">Type</label>
                <div className="space-y-2">
                  <label className="flex items-start space-x-3.5 p-2 border border-gray-200 rounded cursor-pointer hover:bg-slate-50 transition">
                    <input
                      type="radio"
                      name="zoneType"
                      checked={newZoneType === "Public"}
                      onChange={() => setNewZoneType("Public")}
                      className="h-4 w-4 mt-0.5 text-[#ec7211] focus:ring-[#ec7211]"
                    />
                    <div>
                      <p className="font-bold text-gray-900">Public hosted zone</p>
                      <p className="text-[10px] text-gray-400">Routes internet traffic to your resources.</p>
                    </div>
                  </label>

                  <label className="flex items-start space-x-3.5 p-2 border border-gray-200 rounded cursor-pointer hover:bg-slate-50 transition">
                    <input
                      type="radio"
                      name="zoneType"
                      checked={newZoneType === "Private"}
                      onChange={() => setNewZoneType("Private")}
                      className="h-4 w-4 mt-0.5 text-[#ec7211] focus:ring-[#ec7211]"
                    />
                    <div>
                      <p className="font-bold text-gray-900">Private hosted zone</p>
                      <p className="text-[10px] text-gray-400">Routes traffic within one or more VPCs.</p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Conditional Private fields */}
              {newZoneType === "Private" && (
                <div className="p-3 bg-purple-50 border border-purple-100 rounded space-y-3 animate-fade-in">
                  <p className="font-bold text-purple-900">VPC Association</p>
                  
                  <div>
                    <label className="block font-bold text-gray-700 mb-1" htmlFor="vpcId">
                      VPC ID *
                    </label>
                    <input
                      id="vpcId"
                      type="text"
                      placeholder="vpc-1a2b3c4d"
                      value={newZoneVpcId}
                      onChange={(e) => setNewZoneVpcId(e.target.value)}
                      className="h-9 w-full rounded border border-[#aab7b8] px-3 bg-white focus:border-[#ec7211] focus:outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1" htmlFor="vpcRegion">
                      VPC Region
                    </label>
                    <select
                      id="vpcRegion"
                      value={newZoneVpcRegion}
                      onChange={(e) => setNewZoneVpcRegion(e.target.value)}
                      className="h-9 w-full rounded border border-[#aab7b8] px-2 bg-white focus:outline-none"
                    >
                      <option value="us-east-1">US East (N. Virginia)</option>
                      <option value="us-east-2">US East (Ohio)</option>
                      <option value="us-west-1">US West (N. California)</option>
                      <option value="us-west-2">US West (Oregon)</option>
                      <option value="eu-west-1">Europe (Ireland)</option>
                      <option value="ap-southeast-1">Asia Pacific (Singapore)</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Buttons */}
              <div className="pt-4 border-t border-gray-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setCreateDrawerOpen(false)}
                  className="h-8 px-4 rounded border border-[#879596] bg-white font-bold text-gray-700 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-8 px-4 rounded bg-[#ec7211] font-bold text-white hover:bg-[#dd650b] transition disabled:opacity-50"
                >
                  {submitting ? "Creating..." : "Create hosted zone"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. EDIT MODAL */}
      {/* ======================================================== */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md bg-white rounded-md shadow-2xl p-6 animate-zoom-in text-xs">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-sm font-bold text-gray-900">Edit hosted zone: {selectedZone?.name}</h2>
              <button onClick={() => setEditModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-4 w-4" />
              </button>
            </div>

            {actionError && (
              <div className="my-3 flex items-start space-x-2.5 rounded border border-red-200 bg-red-50 p-2.5 text-red-800">
                <AlertTriangle className="h-4.5 w-4.5 text-red-600 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleEditZone} className="mt-3.5 space-y-3.5">
              <div>
                <label className="block font-bold text-gray-700 mb-1" htmlFor="editComment">
                  Description
                </label>
                <textarea
                  id="editComment"
                  rows={3}
                  value={editComment}
                  onChange={(e) => setEditComment(e.target.value)}
                  className="w-full rounded border border-[#aab7b8] p-2 focus:border-[#ec7211] focus:outline-none resize-none"
                />
              </div>

              <div className="border-t border-gray-100 pt-3 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="h-8 px-4 rounded border border-[#879596] bg-white font-bold text-gray-700 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-8 px-4 rounded bg-[#ec7211] font-bold text-white hover:bg-[#dd650b] transition disabled:opacity-50"
                >
                  {submitting ? "Updating..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. DELETE CONFIRMATION MODAL */}
      {/* ======================================================== */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md bg-white rounded shadow-2xl p-6 animate-zoom-in text-xs">
            <div className="flex items-center space-x-2 pb-3 border-b border-gray-100">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
              <h2 className="text-sm font-bold text-gray-900">Delete hosted zone: {selectedZone?.name}</h2>
            </div>

            {actionError && (
              <div className="my-3 flex items-start space-x-2.5 rounded border border-red-200 bg-red-50 p-2.5 text-red-800">
                <AlertTriangle className="h-4.5 w-4.5 text-red-600 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <div className="mt-3.5 space-y-3.5 text-gray-600">
              <p>
                Are you sure you want to delete the hosted zone <strong className="text-gray-900">{selectedZone?.name}</strong> (ID: {selectedZone?.id})?
              </p>
              
              <div className="rounded bg-red-50 border border-red-200 p-3 text-red-800">
                <p className="font-bold flex items-center">
                  <AlertTriangle className="h-4 w-4 mr-1 shrink-0" />
                  Warning
                </p>
                <p className="mt-1 text-[11px]">
                  Deleting this zone will permanently delete all records (A, CNAME, etc.) associated with it. This action cannot be undone.
                </p>
              </div>

              <div>
                <label className="block text-gray-700 font-bold mb-1" htmlFor="confirmText">
                  To confirm deletion, type <code className="font-mono bg-gray-100 text-gray-900 px-1 py-0.5 rounded font-bold">delete</code> below:
                </label>
                <input
                  id="confirmText"
                  type="text"
                  placeholder="delete"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  className="h-9 w-full rounded border border-[#aab7b8] px-3 focus:border-red-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="border-t border-gray-100 pt-3 mt-4 flex items-center justify-end space-x-2">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="h-8 px-4 rounded border border-[#879596] bg-white font-bold text-gray-700 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteZone}
                disabled={submitting || deleteConfirmText.toLowerCase() !== "delete"}
                className="h-8 px-4 rounded bg-red-600 font-bold text-white hover:bg-red-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {submitting ? "Deleting..." : "Delete zone"}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConsoleLayout>
  );
}
