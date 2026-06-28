"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import ConsoleLayout from "@/components/ConsoleLayout";
import { apiRequest, API_BASE_URL } from "@/utils/api";
import { 
  ArrowLeft,
  ChevronRight,
  Plus, 
  Trash2, 
  Search, 
  RefreshCw, 
  X, 
  AlertTriangle,
  Info,
  Upload,
  Download,
  Check,
  ChevronDown,
  Edit2,
  FileText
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

interface DNSRecord {
  id: string;
  hosted_zone_id: string;
  name: string;
  type: string;
  ttl: number;
  value: string;
  routing_policy: "Simple" | "Weighted" | "Failover" | "Multivalue";
  set_identifier: string | null;
  weight: number | null;
  failover_type: "PRIMARY" | "SECONDARY" | null;
  health_check_id: string | null;
  created_at: string;
  updated_at: string;
}

export default function RecordSetsPage() {
  const params = useParams();
  const router = useRouter();
  const zoneId = params.id as string;

  // Zone & Record State
  const [zone, setZone] = useState<HostedZone | null>(null);
  const [records, setRecords] = useState<DNSRecord[]>([]);
  const [loadingZone, setLoadingZone] = useState(true);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recordsError, setRecordsError] = useState<string | null>(null);

  // Tab State
  const [activeTab, setActiveTab] = useState<"records" | "details" | "vpcs">("records");

  // Search & Filters
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [policyFilter, setPolicyFilter] = useState("");

  // Selection
  const [selectedRecordIds, setSelectedRecordIds] = useState<Set<string>>(new Set());

  // Drawers & Modals
  const [drawerMode, setDrawerMode] = useState<"create" | "edit" | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Record Form States
  const [formRecordName, setFormRecordName] = useState("");
  const [formRecordType, setFormRecordType] = useState("A");
  const [formRecordTTL, setFormRecordTTL] = useState(300);
  const [formRecordValue, setFormRecordValue] = useState("");
  const [formRoutingPolicy, setFormRoutingPolicy] = useState<"Simple" | "Weighted" | "Failover" | "Multivalue">("Simple");
  const [formSetIdentifier, setFormSetIdentifier] = useState("");
  const [formWeight, setFormWeight] = useState<number>(100);
  const [formFailoverType, setFormFailoverType] = useState<"PRIMARY" | "SECONDARY">("PRIMARY");
  const [formHealthCheckId, setFormHealthCheckId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Import State
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importStatus, setImportStatus] = useState<{ message: string; errors?: string[] } | null>(null);
  const [importing, setImporting] = useState(false);

  // Toast Notification
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const getSelectedRecord = () => {
    if (selectedRecordIds.size !== 1) return null;
    const recordId = Array.from(selectedRecordIds)[0];
    return records.find((r) => r.id === recordId) || null;
  };

  const selectedRecord = getSelectedRecord();
  const selectedList = records.filter(r => selectedRecordIds.has(r.id));
  const hasDefaultRecordSelected = selectedList.some(
    rec => zone && rec.name === zone.name && (rec.type === "NS" || rec.type === "SOA")
  );
  const isDefaultRecord = !!(selectedRecord && zone && selectedRecord.name === zone.name && (selectedRecord.type === "NS" || selectedRecord.type === "SOA"));

  // Fetch Zone details
  const fetchZoneDetails = async () => {
    setLoadingZone(true);
    setError(null);
    try {
      const data = await apiRequest(`/api/hosted-zones/${zoneId}`);
      setZone(data);
    } catch (err: any) {
      setError(err.message || "Failed to load hosted zone details.");
    } finally {
      setLoadingZone(false);
    }
  };

  // Fetch Records
  const fetchRecords = async () => {
    setLoadingRecords(true);
    setRecordsError(null);
    try {
      const url = `/api/hosted-zones/${zoneId}/records?page=1&page_size=100` + 
                  (query ? `&query=${encodeURIComponent(query)}` : "") + 
                  (typeFilter ? `&type=${typeFilter}` : "") +
                  (policyFilter ? `&routing_policy=${policyFilter}` : "");
      const data = await apiRequest(url);
      setRecords(data.records);
      
      // Clear selection if selected record is no longer present
      setSelectedRecordIds((prev) => {
        const next = new Set<string>();
        prev.forEach((id) => {
          if (data.records.some((r: DNSRecord) => r.id === id)) {
            next.add(id);
          }
        });
        return next;
      });
    } catch (err: any) {
      setRecordsError(err.message || "Failed to load records.");
    } finally {
      setLoadingRecords(false);
    }
  };

  useEffect(() => {
    fetchZoneDetails();
  }, [zoneId]);

  useEffect(() => {
    fetchRecords();
  }, [zoneId, typeFilter, policyFilter]);

  // Debounce search
  useEffect(() => {
    const handler = setTimeout(() => {
      fetchRecords();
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
          setDrawerMode(null);
          setImportModalOpen(false);
          setExportModalOpen(false);
        }
        return;
      }

      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        openCreateDrawer();
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        const searchInput = document.getElementById("record-filter-input");
        if (searchInput) searchInput.focus();
      } else if (e.key === "e" || e.key === "E") {
        if (selectedRecordIds.size === 1) {
          e.preventDefault();
          openEditDrawer();
        }
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedRecordIds.size > 0 && !hasDefaultRecordSelected) {
          e.preventDefault();
          handleDeleteRecords();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        setDrawerMode(null);
        setImportModalOpen(false);
        setExportModalOpen(false);
        setSelectedRecordIds(new Set());
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [records, selectedRecordIds, hasDefaultRecordSelected]);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };


  const toggleRecordSelection = (id: string) => {
    setSelectedRecordIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedRecordIds((prev) => {
      if (prev.size === records.length) {
        return new Set();
      } else {
        return new Set(records.map(r => r.id));
      }
    });
  };

  // Open Create Drawer
  const openCreateDrawer = () => {
    setFormRecordName("");
    setFormRecordType("A");
    setFormRecordTTL(300);
    setFormRecordValue("");
    setFormRoutingPolicy("Simple");
    setFormSetIdentifier("");
    setFormWeight(100);
    setFormFailoverType("PRIMARY");
    setFormHealthCheckId("");
    setFormError(null);
    setDrawerMode("create");
  };

  // Open Edit Drawer
  const openEditDrawer = () => {
    const record = getSelectedRecord();
    if (!record) return;

    // Standardize record name relative to zone
    let relativeName = record.name;
    if (zone && relativeName.endsWith(zone.name)) {
      relativeName = relativeName.substring(0, relativeName.length - zone.name.length);
      if (relativeName.endsWith(".")) {
        relativeName = relativeName.slice(0, -1);
      }
    }
    if (relativeName === "@") relativeName = "";

    setFormRecordName(relativeName);
    setFormRecordType(record.type);
    setFormRecordTTL(record.ttl);
    setFormRecordValue(record.value);
    setFormRoutingPolicy(record.routing_policy);
    setFormSetIdentifier(record.set_identifier || "");
    setFormWeight(record.weight !== null ? record.weight : 100);
    setFormFailoverType(record.failover_type || "PRIMARY");
    setFormHealthCheckId(record.health_check_id || "");
    setFormError(null);
    setDrawerMode("edit");
  };

  // Save Record Form
  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      if (!formRecordValue.trim()) {
        throw new Error("Value is required.");
      }

      const payload: any = {
        name: formRecordName,
        type: formRecordType,
        ttl: Number(formRecordTTL),
        value: formRecordValue.trim(),
        routing_policy: formRoutingPolicy,
      };

      if (formRoutingPolicy !== "Simple") {
        if (!formSetIdentifier.trim()) {
          throw new Error("Set identifier is required for non-Simple routing policies.");
        }
        payload.set_identifier = formSetIdentifier.trim();
      }

      if (formRoutingPolicy === "Weighted") {
        payload.weight = Number(formWeight);
      } else if (formRoutingPolicy === "Failover") {
        payload.failover_type = formFailoverType;
        if (formHealthCheckId.trim()) {
          payload.health_check_id = formHealthCheckId.trim();
        }
      }

      if (drawerMode === "create") {
        await apiRequest(`/api/hosted-zones/${zoneId}/records`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast(`Successfully created record ${formRecordName || "@"}.${zone?.name || ""}`);
      } else {
        const record = getSelectedRecord();
        if (!record) return;
        
        // TTL and values can be edited
        await apiRequest(`/api/hosted-zones/${zoneId}/records/${record.id}`, {
          method: "PUT",
          body: JSON.stringify({
            ttl: payload.ttl,
            value: payload.value,
            routing_policy: payload.routing_policy,
            set_identifier: payload.set_identifier,
            weight: payload.weight,
            failover_type: payload.failover_type,
            health_check_id: payload.health_check_id
          }),
        });
        showToast(`Successfully updated record ${record.name}`);
      }

      setDrawerMode(null);
      fetchRecords();
      fetchZoneDetails(); // Update record count cached
    } catch (err: any) {
      setFormError(err.message || "Failed to save record");
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Selected Records (Bulk Delete)
  const handleDeleteRecords = async () => {
    if (selectedRecordIds.size === 0) return;

    const selectedList = records.filter(r => selectedRecordIds.has(r.id));
    const recordNamesStr = selectedList.map(r => `${r.name} (${r.type})`).join(", ");

    if (confirm(`Are you sure you want to delete the following ${selectedRecordIds.size} record(s)?\n\n${recordNamesStr}`)) {
      try {
        const response = await apiRequest(`/api/hosted-zones/${zoneId}/records/bulk-delete`, {
          method: "POST",
          body: JSON.stringify({
            record_ids: Array.from(selectedRecordIds)
          }),
        });
        
        if (response.errors && response.errors.length > 0) {
          showToast(`Bulk delete partial success`, "error");
          alert(`Some records could not be deleted:\n` + response.errors.join("\n"));
        } else {
          showToast(response.message || `Successfully deleted ${selectedRecordIds.size} record(s)`);
        }
        
        setSelectedRecordIds(new Set());
        fetchRecords();
        fetchZoneDetails();
      } catch (err: any) {
        alert(err.message || "Failed to delete records");
      }
    }
  };

  // Import Zone File Handler
  const handleImportZoneFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;

    setImporting(true);
    setImportStatus(null);

    const formData = new FormData();
    formData.append("file", importFile);

    try {
      const data = await apiRequest(`/api/hosted-zones/${zoneId}/import`, {
        method: "POST",
        body: formData,
      });

      setImportStatus({
        message: data.message,
        errors: data.errors,
      });
      showToast("BIND zone file import completed.");
      setImportFile(null);
      fetchRecords();
      fetchZoneDetails();
    } catch (err: any) {
      setImportStatus({
        message: err.message || "Failed to import BIND file.",
      });
    } finally {
      setImporting(false);
    }
  };

  // Export Zone File Handler
  const handleExportZone = async (format: "bind" | "json") => {
    try {
      if (format === "json") {
        const data = await apiRequest(`/api/hosted-zones/${zoneId}/export?format=json`);
        // Trigger client-side json download
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${zone?.name || "zone"}_export.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast("Successfully exported zone as JSON file.");
      } else {
        // Fetch bind text content
        const response = await apiRequest(`/api/hosted-zones/${zoneId}/export?format=bind`);
        const text = await response.text();
        const blob = new Blob([text], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${zone?.name || "zone"}txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast("Successfully exported zone as BIND file.");
      }
      setExportModalOpen(false);
    } catch (err: any) {
      alert(err.message || "Failed to export hosted zone.");
    }
  };

  return (
    <ConsoleLayout>
      {/* Toast */}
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
        <Link href="/hosted-zones" className="hover:underline">Route 53</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href="/hosted-zones" className="hover:underline">Hosted zones</Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-gray-900 font-semibold">{zone?.name || zoneId}</span>
      </div>

      {/* Navigation Header back button */}
      <div className="mt-3 flex items-center space-x-3">
        <Link 
          href="/hosted-zones"
          className="flex h-8 w-8 items-center justify-center rounded border border-[#879596] bg-white text-gray-600 hover:bg-[#f2f3f3] transition active:bg-gray-200"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900 md:text-2xl flex items-center space-x-2">
            <span>{zone?.name || "Loading..."}</span>
            {zone && (
              <span className={`text-xs px-2 py-0.5 rounded font-bold ${
                zone.type === "Public" 
                  ? "bg-green-100 text-green-800" 
                  : "bg-purple-100 text-purple-800"
              }`}>
                {zone.type} hosted zone
              </span>
            )}
          </h1>
        </div>
      </div>

      {/* TABS SELECTOR */}
      <div className="mt-6 flex border-b border-[#eaeded] text-xs font-bold text-[#545b64] select-none">
        <button
          onClick={() => setActiveTab("records")}
          className={`px-6 py-3.5 border-b-2 -mb-[2px] transition ${
            activeTab === "records"
              ? "border-[#ec7211] text-gray-900"
              : "border-transparent hover:text-gray-900"
          }`}
        >
          Records ({records.length})
        </button>
        <button
          onClick={() => setActiveTab("details")}
          className={`px-6 py-3.5 border-b-2 -mb-[2px] transition ${
            activeTab === "details"
              ? "border-[#ec7211] text-gray-900"
              : "border-transparent hover:text-gray-900"
          }`}
        >
          Hosted zone details
        </button>
        <button
          onClick={() => setActiveTab("vpcs")}
          className={`px-6 py-3.5 border-b-2 -mb-[2px] transition ${
            activeTab === "vpcs"
              ? "border-[#ec7211] text-gray-900"
              : "border-transparent hover:text-gray-900"
          }`}
        >
          VPC Associations
        </button>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: RECORDS LIST VIEW */}
      {/* ======================================================== */}
      {activeTab === "records" && (
        <div className="mt-4">
          
          {/* Action Row */}
          <div className="flex flex-wrap gap-2.5 items-center justify-between bg-white border border-[#eaeded] p-3 rounded-t text-xs">
            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={openCreateDrawer}
                className="flex h-8 items-center space-x-1 rounded bg-[#ec7211] px-4 font-bold text-white hover:bg-[#dd650b] transition"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create record</span>
              </button>

              {selectedRecordIds.size === 1 ? (
                <button
                  onClick={openEditDrawer}
                  className="flex h-8 items-center space-x-1 rounded border border-[#879596] bg-white px-3.5 font-bold text-gray-700 hover:bg-gray-50 transition"
                >
                  <Edit2 className="h-3.5 w-3.5 text-gray-500" />
                  <span>Edit record</span>
                </button>
              ) : (
                <button
                  disabled
                  className="flex h-8 items-center space-x-1 rounded border border-gray-200 bg-gray-50 px-3.5 font-bold text-gray-300 cursor-not-allowed"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  <span>Edit record</span>
                </button>
              )}

              {selectedRecordIds.size > 0 && !hasDefaultRecordSelected ? (
                <button
                  onClick={handleDeleteRecords}
                  className="flex h-8 items-center space-x-1 rounded border border-red-300 bg-white px-3.5 font-bold text-red-600 hover:bg-red-50 hover:border-red-400 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete record {selectedRecordIds.size > 1 ? `(${selectedRecordIds.size})` : ""}</span>
                </button>
              ) : (
                <button
                  disabled
                  title={hasDefaultRecordSelected ? "Cannot delete default NS/SOA records" : "Select one or more records to delete"}
                  className="flex h-8 items-center space-x-1 rounded border border-gray-200 bg-gray-50 px-3.5 font-bold text-gray-300 cursor-not-allowed"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete record {selectedRecordIds.size > 1 ? `(${selectedRecordIds.size})` : ""}</span>
                </button>
              )}

              <span className="w-[1px] bg-gray-200 h-8 self-center mx-1"></span>

              {/* Import BIND button */}
              <button
                onClick={() => {
                  setImportStatus(null);
                  setImportFile(null);
                  setImportModalOpen(true);
                }}
                className="flex h-8 items-center space-x-1 rounded border border-[#879596] bg-white px-3.5 font-bold text-gray-700 hover:bg-gray-50 transition"
              >
                <Upload className="h-3.5 w-3.5 text-gray-500" />
                <span>Import zone file</span>
              </button>

              {/* Export Zone button */}
              <button
                onClick={() => setExportModalOpen(true)}
                className="flex h-8 items-center space-x-1 rounded border border-[#879596] bg-white px-3.5 font-bold text-gray-700 hover:bg-gray-50 transition"
              >
                <Download className="h-3.5 w-3.5 text-gray-500" />
                <span>Export zone</span>
              </button>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <span className="hidden lg:inline text-[10px] text-gray-400 mr-2 bg-slate-100 py-1 px-1.5 rounded">
                ⌨ Shortcuts: <kbd className="font-mono bg-white border px-1 py-0.5 rounded text-gray-600 font-bold">N</kbd> Create, <kbd className="font-mono bg-white border px-1 py-0.5 rounded text-gray-600 font-bold">S</kbd> Search, <kbd className="font-mono bg-white border px-1 py-0.5 rounded text-gray-600 font-bold">E</kbd> Edit, <kbd className="font-mono bg-white border px-1 py-0.5 rounded text-gray-600 font-bold">Del</kbd> Delete
              </span>
              {/* Search Box */}
              <div className="relative flex-1 md:w-56">
                <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 text-gray-400">
                  <Search className="h-3.5 w-3.5" />
                </span>
                <input
                  id="record-filter-input"
                  type="text"
                  placeholder="Filter records"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="h-8 w-full rounded border border-[#aab7b8] pl-8 pr-3 outline-none focus:border-[#ec7211] focus:ring-1 focus:ring-[#ec7211]"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-8 rounded border border-[#aab7b8] px-1 text-gray-700 focus:outline-none"
              >
                <option value="">All Types</option>
                <option value="A">A</option>
                <option value="AAAA">AAAA</option>
                <option value="CNAME">CNAME</option>
                <option value="TXT">TXT</option>
                <option value="MX">MX</option>
                <option value="NS">NS</option>
                <option value="PTR">PTR</option>
                <option value="SOA">SOA</option>
                <option value="SRV">SRV</option>
                <option value="CAA">CAA</option>
              </select>

              <select
                value={policyFilter}
                onChange={(e) => setPolicyFilter(e.target.value)}
                className="h-8 rounded border border-[#aab7b8] px-1 text-gray-700 focus:outline-none"
              >
                <option value="">All Policies</option>
                <option value="Simple">Simple</option>
                <option value="Weighted">Weighted</option>
                <option value="Failover">Failover</option>
                <option value="Multivalue">Multivalue</option>
              </select>

              <button 
                onClick={fetchRecords}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#879596] bg-white text-gray-600 hover:bg-[#f2f3f3]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingRecords ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {/* Records Table */}
          <div className="overflow-x-auto bg-white border-x border-b border-[#eaeded] rounded-b">
            <table className="w-full table-auto border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#eaeded] bg-[#f2f3f3] font-bold text-gray-700 select-none">
                  <th className="px-4 py-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={records.length > 0 && selectedRecordIds.size === records.length}
                      onChange={toggleSelectAll}
                      className="h-3.5 w-3.5 rounded border-gray-300 text-[#ec7211] focus:ring-[#ec7211]"
                    />
                  </th>
                  <th className="px-4 py-3 min-w-[200px]">Record name</th>
                  <th className="px-4 py-3 w-24">Type</th>
                  <th className="px-4 py-3 w-32">Routing policy</th>
                  <th className="px-4 py-3 w-32">Differentiator</th>
                  <th className="px-4 py-3 w-20">Alias</th>
                  <th className="px-4 py-3 min-w-[250px]">Value/Route traffic to</th>
                  <th className="px-4 py-3 w-24">TTL (s)</th>
                </tr>
              </thead>
              <tbody>
                {loadingRecords ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-16 text-center text-gray-400 font-medium">
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#ec7211] border-t-transparent mx-auto mb-2"></div>
                      Loading records...
                    </td>
                  </tr>
                ) : recordsError ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-16 text-center text-red-500 font-medium">
                      <AlertTriangle className="h-5 w-5 mx-auto mb-2 text-red-400" />
                      {recordsError}
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-16 text-center text-gray-500 font-medium">
                      No records matched the filter criteria.
                    </td>
                  </tr>
                ) : (
                  records.map((rec) => {
                    const isSelected = selectedRecordIds.has(rec.id);
                    const isDefault = rec.name === zone?.name && (rec.type === "NS" || rec.type === "SOA");
                    return (
                      <tr
                        key={rec.id}
                        className={`border-b border-[#eaeded] transition cursor-pointer hover:bg-slate-50 ${
                          isSelected ? "bg-blue-50/50 hover:bg-blue-50" : ""
                        }`}
                        onClick={() => toggleRecordSelection(rec.id)}
                      >
                        <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRecordSelection(rec.id)}
                            className="h-3.5 w-3.5 rounded border-gray-300 text-[#ec7211] focus:ring-[#ec7211]"
                          />
                        </td>
                        <td className="px-4 py-3 font-semibold text-gray-800 select-all">{rec.name}</td>
                        <td className="px-4 py-3">
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-bold font-mono text-[10px] text-slate-800">
                            {rec.type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-600">{rec.routing_policy}</td>
                        <td className="px-4 py-3 text-gray-600 font-mono">
                          {rec.set_identifier ? rec.set_identifier : "-"}
                          {rec.routing_policy === "Weighted" && rec.weight !== null && (
                            <span className="ml-1.5 text-gray-400 font-sans text-[10px]">(Weight: {rec.weight})</span>
                          )}
                          {rec.routing_policy === "Failover" && rec.failover_type && (
                            <span className="ml-1.5 text-gray-400 font-sans text-[10px]">({rec.failover_type})</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-500">No</td>
                        <td className="px-4 py-3 font-mono text-gray-600 whitespace-pre-wrap select-all leading-relaxed max-w-sm truncate">
                          {rec.value}
                        </td>
                        <td className="px-4 py-3 text-gray-600">{rec.ttl}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: HOSTED ZONE DETAILS */}
      {/* ======================================================== */}
      {activeTab === "details" && (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-gray-700 bg-white border border-[#eaeded] p-6 rounded shadow-sm">
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-gray-900">Hosted zone metadata</h2>
            
            <div className="grid grid-cols-3 gap-2 border-b border-gray-100 pb-2">
              <span className="font-semibold text-gray-500">Domain name</span>
              <span className="col-span-2 font-bold text-gray-800 select-all">{zone?.name}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 border-b border-gray-100 pb-2">
              <span className="font-semibold text-gray-500">Hosted zone ID</span>
              <span className="col-span-2 font-mono text-gray-800 select-all">{zone?.id}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 border-b border-gray-100 pb-2">
              <span className="font-semibold text-gray-500">Type</span>
              <span className="col-span-2">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  zone?.type === "Public" ? "bg-green-100 text-green-800" : "bg-purple-100 text-purple-800"
                }`}>
                  {zone?.type}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 border-b border-gray-100 pb-2">
              <span className="font-semibold text-gray-500">Description</span>
              <span className="col-span-2 text-gray-600">{zone?.comment || "No description provided."}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 pb-2">
              <span className="font-semibold text-gray-500">Created date</span>
              <span className="col-span-2 text-gray-600">
                {zone?.created_at ? new Date(zone.created_at).toLocaleString() : "-"}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold text-gray-900">Name servers</h2>
            <p className="text-gray-500 text-[11px]">
              Use these name servers at your domain registrar to delegate DNS authority to this hosted zone:
            </p>
            <div className="rounded bg-slate-50 border border-slate-200 p-4 font-mono text-[11px] text-slate-800 space-y-1.5 select-all">
              {records
                .filter((r) => r.type === "NS" && r.name === zone?.name)
                .map((r) => r.value.split("\n").map((ns, idx) => (
                  <p key={idx}>{ns}</p>
                )))}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: ASSOCIATED VPCS (PRIVATE ZONES ONLY) */}
      {/* ======================================================== */}
      {activeTab === "vpcs" && (
        <div className="mt-5 bg-white border border-[#eaeded] p-6 rounded shadow-sm text-xs text-gray-700">
          <h2 className="text-sm font-bold text-gray-900 mb-3">VPC Associations</h2>
          
          {zone?.type === "Private" ? (
            <div className="overflow-x-auto border border-gray-200 rounded">
              <table className="w-full table-auto border-collapse text-left">
                <thead>
                  <tr className="bg-gray-50 font-bold border-b border-gray-200 text-gray-700">
                    <th className="px-4 py-2.5">VPC ID</th>
                    <th className="px-4 py-2.5">VPC Region</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-gray-100">
                    <td className="px-4 py-3 font-mono font-semibold text-gray-800 select-all">{zone.vpc_id}</td>
                    <td className="px-4 py-3 text-gray-600">{zone.vpc_region}</td>
                    <td className="px-4 py-3 text-green-700 font-semibold flex items-center">
                      <Check className="h-4 w-4 mr-1 shrink-0 bg-green-100 rounded-full p-0.5" />
                      Associated
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded border border-blue-200 bg-blue-50 p-4 text-blue-800 flex items-start space-x-3">
              <Info className="h-5 w-5 shrink-0 mt-0.5 text-blue-600" />
              <div>
                <p className="font-bold text-sm text-blue-900">Public hosted zone</p>
                <p className="mt-1 text-[11px]">
                  This is a public hosted zone. Public hosted zones are visible on the internet and do not need to be associated with virtual private clouds (VPCs).
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* 1. CREATE / EDIT RECORD SIDE DRAWER */}
      {/* ======================================================== */}
      {drawerMode && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 transition-opacity">
          <div className="w-full max-w-lg bg-white h-full flex flex-col shadow-2xl p-6 overflow-y-auto animate-slide-in text-xs">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-sm font-bold text-gray-900">
                {drawerMode === "create" ? "Create record" : `Edit record: ${getSelectedRecord()?.name}`}
              </h2>
              <button onClick={() => setDrawerMode(null)} className="text-gray-400 hover:text-gray-600 p-1">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer form error */}
            {formError && (
              <div className="my-3 flex items-start space-x-2.5 rounded border border-red-200 bg-red-50 p-2.5 text-red-800">
                <AlertTriangle className="h-4.5 w-4.5 text-red-600 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSaveRecord} className="flex-1 mt-4 space-y-4">
              
              {/* Record Name (Subdomain prefix) */}
              <div>
                <label className="block font-bold text-gray-700 mb-1" htmlFor="recordSubdomain">
                  Record name
                </label>
                <div className="flex items-center max-w-md">
                  <input
                    id="recordSubdomain"
                    type="text"
                    disabled={drawerMode === "edit"}
                    placeholder="e.g. www"
                    value={formRecordName}
                    onChange={(e) => setFormRecordName(e.target.value)}
                    className="h-9 flex-1 rounded-l border border-[#aab7b8] px-3 focus:border-[#ec7211] focus:outline-none disabled:bg-gray-100 disabled:text-gray-500"
                  />
                  <span className="h-9 flex items-center bg-gray-100 border border-y border-r border-[#aab7b8] px-3.5 rounded-r font-semibold text-gray-500 select-none">
                    .{zone?.name}
                  </span>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">
                  Leave blank to define a record for the apex domain (e.g. {zone?.name}).
                </p>
              </div>

              {/* Record Type */}
              <div>
                <label className="block font-bold text-gray-700 mb-1" htmlFor="recordType">
                  Record type
                </label>
                <select
                  id="recordType"
                  disabled={drawerMode === "edit"}
                  value={formRecordType}
                  onChange={(e) => setFormRecordType(e.target.value)}
                  className="h-9 w-full max-w-xs rounded border border-[#aab7b8] px-2 focus:outline-none disabled:bg-gray-100"
                >
                  <option value="A">A - Routes traffic to an IPv4 address</option>
                  <option value="AAAA">AAAA - Routes traffic to an IPv6 address</option>
                  <option value="CNAME">CNAME - Routes traffic to another domain name</option>
                  <option value="TXT">TXT - Text record (for domain validations)</option>
                  <option value="MX">MX - Mail exchanger (routes mail to servers)</option>
                  <option value="NS">NS - Name servers for the zone</option>
                  <option value="PTR">PTR - Pointer record (IP to domain name mapping)</option>
                  <option value="SOA">SOA - Start of Authority for the zone</option>
                  <option value="SRV">SRV - Service locator</option>
                  <option value="CAA">CAA - Certification Authority Authorization</option>
                </select>
              </div>

              {/* Value Textarea */}
              <div>
                <label className="block font-bold text-gray-700 mb-1" htmlFor="recordValue">
                  Value *
                </label>
                <textarea
                  id="recordValue"
                  rows={4}
                  placeholder={
                    formRecordType === "A" ? "192.0.2.1\n198.51.100.2" :
                    formRecordType === "CNAME" ? "target-host.example.com." :
                    formRecordType === "PTR" ? "hostname.example.com." :
                    formRecordType === "TXT" ? '"sample text values here"' : 
                    "Enter record value(s), one per line"
                  }
                  value={formRecordValue}
                  onChange={(e) => setFormRecordValue(e.target.value)}
                  className="w-full rounded border border-[#aab7b8] p-2.5 font-mono text-[11px] focus:border-[#ec7211] focus:outline-none resize-none"
                  required
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  Enter multiple values on separate lines.
                </p>
              </div>

              {/* TTL (Seconds) */}
              <div>
                <label className="block font-bold text-gray-700 mb-1" htmlFor="recordTTL">
                  TTL (Seconds)
                </label>
                <input
                  id="recordTTL"
                  type="number"
                  min={0}
                  value={formRecordTTL}
                  onChange={(e) => setFormRecordTTL(Number(e.target.value))}
                  className="h-9 w-full max-w-xs rounded border border-[#aab7b8] px-3 focus:outline-none"
                  required
                />
              </div>

              {/* Routing Policy Dropdown */}
              <div>
                <label className="block font-bold text-gray-700 mb-1" htmlFor="routingPolicy">
                  Routing policy
                </label>
                <select
                  id="routingPolicy"
                  disabled={isDefaultRecord}
                  value={formRoutingPolicy}
                  onChange={(e) => setFormRoutingPolicy(e.target.value as any)}
                  className="h-9 w-full max-w-xs rounded border border-[#aab7b8] px-2 focus:outline-none disabled:bg-gray-100"
                >
                  <option value="Simple">Simple routing</option>
                  <option value="Weighted">Weighted routing</option>
                  <option value="Failover">Failover routing</option>
                  <option value="Multivalue">Multivalue answer routing</option>
                </select>
              </div>

              {/* Conditional Policy Inputs */}
              {formRoutingPolicy !== "Simple" && (
                <div className="p-3 bg-blue-50 border border-blue-100 rounded space-y-3 animate-fade-in">
                  <p className="font-bold text-blue-900 flex items-center">
                    <Info className="h-4 w-4 mr-1 shrink-0" />
                    Routing Policy Configuration
                  </p>

                  {/* Set ID */}
                  <div>
                    <label className="block font-bold text-gray-700 mb-1" htmlFor="setIdentifier">
                      Set ID / Record ID *
                    </label>
                    <input
                      id="setIdentifier"
                      type="text"
                      placeholder="e.g. us-east-1-primary"
                      value={formSetIdentifier}
                      onChange={(e) => setFormSetIdentifier(e.target.value)}
                      className="h-9 w-full bg-white rounded border border-[#aab7b8] px-3 focus:outline-none"
                      required
                    />
                    <p className="text-[10px] text-gray-400 mt-1">
                      A unique identifier that differentiates this record from others of the same name and type.
                    </p>
                  </div>

                  {/* Weighted fields */}
                  {formRoutingPolicy === "Weighted" && (
                    <div>
                      <label className="block font-bold text-gray-700 mb-1" htmlFor="recordWeight">
                        Weight (0 - 255) *
                      </label>
                      <input
                        id="recordWeight"
                        type="number"
                        min={0}
                        max={255}
                        value={formWeight}
                        onChange={(e) => setFormWeight(Number(e.target.value))}
                        className="h-9 w-full max-w-xs bg-white rounded border border-[#aab7b8] px-3 focus:outline-none"
                        required
                      />
                      <p className="text-[10px] text-gray-400 mt-1">
                        Determines the proportion of DNS queries to route to this record.
                      </p>
                    </div>
                  )}

                  {/* Failover fields */}
                  {formRoutingPolicy === "Failover" && (
                    <div className="space-y-2">
                      <label className="block font-bold text-gray-700">Failover type *</label>
                      <div className="flex items-center space-x-4">
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="radio"
                            name="failoverType"
                            checked={formFailoverType === "PRIMARY"}
                            onChange={() => setFormFailoverType("PRIMARY")}
                            className="h-4 w-4 text-[#ec7211] focus:ring-[#ec7211]"
                          />
                          <span className="font-semibold text-gray-800">Primary</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="radio"
                            name="failoverType"
                            checked={formFailoverType === "SECONDARY"}
                            onChange={() => setFormFailoverType("SECONDARY")}
                            className="h-4 w-4 text-[#ec7211] focus:ring-[#ec7211]"
                          />
                          <span className="font-semibold text-gray-800">Secondary</span>
                        </label>
                      </div>

                      {/* Mock Health Check ID */}
                      <div className="pt-2">
                        <label className="block font-bold text-gray-700 mb-1" htmlFor="healthCheckId">
                          Health Check ID (Optional)
                        </label>
                        <input
                          id="healthCheckId"
                          type="text"
                          placeholder="e.g. hc-55aa22bb"
                          value={formHealthCheckId}
                          onChange={(e) => setFormHealthCheckId(e.target.value)}
                          className="h-9 w-full bg-white rounded border border-[#aab7b8] px-3 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Form Buttons */}
              <div className="pt-4 border-t border-gray-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setDrawerMode(null)}
                  className="h-8 px-4 rounded border border-[#879596] bg-white font-bold text-gray-700 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-8 px-4 rounded bg-[#ec7211] font-bold text-white hover:bg-[#dd650b] transition disabled:opacity-50"
                >
                  {submitting ? "Saving..." : drawerMode === "create" ? "Create records" : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. IMPORT BIND ZONE FILE MODAL */}
      {/* ======================================================== */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-lg bg-white rounded shadow-2xl p-6 animate-zoom-in text-xs">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-sm font-bold text-gray-900">Import BIND zone file</h2>
              <button 
                onClick={() => {
                  setImportModalOpen(false);
                  setImportFile(null);
                  setImportStatus(null);
                }} 
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <form onSubmit={handleImportZoneFile} className="mt-4 space-y-4">
              <p className="text-gray-600">
                Upload a standard BIND zone configuration file (usually `.txt`, `.zone`, or `.conf`) to bulk import records. Default zone NS and SOA directives will be ignored to preserve existing definitions.
              </p>

              <div>
                <label className="block font-bold text-gray-700 mb-1.5">Select Zone File *</label>
                <input
                  type="file"
                  accept=".txt,.zone,.conf,.db"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="w-full rounded border border-[#aab7b8] px-2 py-1.5 focus:outline-none"
                  required
                />
              </div>

              {/* Status Report */}
              {importStatus && (
                <div className={`p-3 rounded border text-xs ${
                  importStatus.errors && importStatus.errors.length > 0
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-green-200 bg-green-50 text-green-900"
                }`}>
                  <p className="font-bold flex items-center">
                    {importStatus.errors && importStatus.errors.length > 0 ? (
                      <AlertTriangle className="h-4.5 w-4.5 mr-1 shrink-0 text-amber-600" />
                    ) : (
                      <Check className="h-4.5 w-4.5 mr-1 shrink-0 text-green-600 bg-green-100 rounded-full p-0.5" />
                    )}
                    Import Report
                  </p>
                  <p className="mt-1 font-semibold">{importStatus.message}</p>
                  
                  {importStatus.errors && importStatus.errors.length > 0 && (
                    <div className="mt-2 max-h-32 overflow-y-auto space-y-1 font-mono text-[10px] text-amber-700 bg-white/70 p-2 rounded">
                      <p className="font-bold text-[11px] mb-1">Warnings / Failures:</p>
                      {importStatus.errors.map((err, idx) => (
                        <p key={idx}>- {err}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Footer */}
              <div className="border-t border-gray-100 pt-3 mt-5 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setImportModalOpen(false);
                    setImportFile(null);
                    setImportStatus(null);
                  }}
                  className="h-8 px-4 rounded border border-[#879596] bg-white font-bold text-gray-700 hover:bg-gray-50 transition"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={importing || !importFile}
                  className="h-8 px-4 rounded bg-[#ec7211] font-bold text-white hover:bg-[#dd650b] transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {importing ? "Importing..." : "Upload & Import"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. EXPORT ZONE OPTION MODAL */}
      {/* ======================================================== */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm bg-white rounded shadow-2xl p-6 animate-zoom-in text-xs">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-sm font-bold text-gray-900">Export hosted zone: {zone?.name}</h2>
              <button onClick={() => setExportModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <p className="text-gray-600">
                Select your preferred export layout. We support standard RFC-compliant BIND text configurations, or a JSON structure mapping details and routing specifications.
              </p>

              <div className="grid grid-cols-2 gap-3.5">
                <button
                  onClick={() => handleExportZone("bind")}
                  className="flex flex-col items-center justify-center border border-gray-200 rounded p-4 hover:border-[#ec7211] hover:bg-orange-50/20 transition cursor-pointer"
                >
                  <FileText className="h-7 w-7 text-blue-600 mb-2" />
                  <span className="font-bold text-gray-800">BIND Format</span>
                  <span className="text-[10px] text-gray-400 mt-1">Standard RFC .txt file</span>
                </button>

                <button
                  onClick={() => handleExportZone("json")}
                  className="flex flex-col items-center justify-center border border-gray-200 rounded p-4 hover:border-[#ec7211] hover:bg-orange-50/20 transition cursor-pointer"
                >
                  <CodeIcon /> {/* Let's use custom inline code icon */}
                  <span className="font-bold text-gray-800">JSON Format</span>
                  <span className="text-[10px] text-gray-400 mt-1">Structured data schema</span>
                </button>
              </div>
            </div>

            <div className="border-t border-gray-100 pt-3 mt-5 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="h-8 px-4 rounded border border-[#879596] bg-white font-bold text-gray-700 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </ConsoleLayout>
  );
}

// Simple Inline JSON Code Icon
function CodeIcon() {
  return (
    <svg className="h-7 w-7 text-green-600 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}
