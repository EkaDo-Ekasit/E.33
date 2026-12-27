import React, { useMemo, useState } from "react";
import {
  Globe2,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  Download,
  Plus,
  Send,
  Search,
  Brain,
  AlertTriangle,
  FileCode2,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendPartnerNode,
  buildPartnerReceiptText,
  InstitutionalPartnerNode,
  PartnerCategory,
  verifyPartnerChain,
} from "../utils/partnerRegistry";

interface PartnerRegistryViewProps {
  partners: InstitutionalPartnerNode[];
  onPartnersChange: (next: InstitutionalPartnerNode[]) => void;
  onEmitPartnerFrame: (partner: InstitutionalPartnerNode) => void;
  onTriggerKhandhaIntake: (partner: InstitutionalPartnerNode) => void;
}

const CATEGORY_LABELS: Record<PartnerCategory, string> = {
  CORE_ANCHOR: "Core Anchor",
  UNESCO_NODE: "UNESCO Node",
  SCIENTIFIC_LAB: "Scientific Lab",
  CULTURAL_HERITAGE: "Cultural Heritage",
  TELEMETRY_OBSERVER: "Telemetry Observer",
};

export const PartnerRegistryView: React.FC<PartnerRegistryViewProps> = ({
  partners,
  onPartnersChange,
  onEmitPartnerFrame,
  onTriggerKhandhaIntake,
}) => {
  const defaultSelected =
    partners.find((p) => p.nodeCode === "UNESCO-CN-001") ?? partners[partners.length - 1] ?? null;

  const [selectedId, setSelectedId] = useState<string>(defaultSelected?.id ?? "");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | PartnerCategory>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Append-only onboarding form state
  const [nodeCode, setNodeCode] = useState<string>("");
  const [organizationName, setOrganizationName] = useState<string>("");
  const [thaiLabel, setThaiLabel] = useState<string>("");
  const [countryCode, setCountryCode] = useState<string>("CN");
  const [category, setCategory] = useState<PartnerCategory>("UNESCO_NODE");
  const [scopeSummary, setScopeSummary] = useState<string>("");

  const chainCheck = useMemo(() => verifyPartnerChain(partners), [partners]);

  const selectedPartner = useMemo(() => {
    return (
      partners.find((p) => p.id === selectedId) ??
      partners.find((p) => p.nodeCode === "UNESCO-CN-001") ??
      partners[partners.length - 1] ??
      null
    );
  }, [partners, selectedId]);

  const unescoChinaNode = useMemo(
    () => partners.find((p) => p.nodeCode === "UNESCO-CN-001") ?? null,
    [partners]
  );

  const filteredPartners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return partners
      .filter((item) => (categoryFilter === "ALL" ? true : item.category === categoryFilter))
      .filter((item) => {
        if (!q) return true;
        return (
          item.nodeCode.toLowerCase().includes(q) ||
          item.organizationName.toLowerCase().includes(q) ||
          item.thaiLabel.toLowerCase().includes(q) ||
          item.countryCode.toLowerCase().includes(q)
        );
      })
      .slice()
      .reverse();
  }, [partners, categoryFilter, searchQuery]);

  const handleCopyReceipt = async (node: InstitutionalPartnerNode) => {
    const receipt = buildPartnerReceiptText(node);
    try {
      await navigator.clipboard.writeText(receipt);
      setCopiedId(node.id);
      toast.success(`คัดลอกใบรับรอง ${node.nodeCode} เรียบร้อย`, {
        description: `FNV-1a-64: ${node.fnv1a64Digest}`,
      });
      setTimeout(() => setCopiedId((prev) => (prev === node.id ? null : prev)), 2000);
    } catch {
      toast.error("ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาใช้ปุ่ม Export JSON");
    }
  };

  const handleExportRegistryJson = () => {
    const payload = {
      protocol: "EKADONIS-PARTNER-REGISTRY-V1",
      governance: "ADD_MORE_NEVER_ERASE",
      exportedAt: new Date().toISOString(),
      chainVerification: chainCheck,
      records: partners,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ekadonis_partner_registry_seq${partners.length}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported Partner Registry JSON", {
      description: `${partners.length} append-only records exported.`,
    });
  };

  const handleVerifyChainClick = () => {
    if (chainCheck.valid) {
      toast.success("Registry Chain Verified", {
        description: chainCheck.reason,
      });
    } else {
      toast.error("Registry Chain Integrity Alert", {
        description: chainCheck.reason,
      });
    }
  };

  const handleAppendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const next = await appendPartnerNode(partners, {
        nodeCode,
        organizationName,
        thaiLabel,
        countryCode,
        category,
        scopeSummary,
      });
      onPartnersChange(next);
      const newest = next[next.length - 1];
      setSelectedId(newest.id);
      setNodeCode("");
      setOrganizationName("");
      setThaiLabel("");
      setScopeSummary("");
      toast.success(`รับ ${newest.nodeCode} เข้าระบบเรียบร้อย (SEQ=${newest.seq})`, {
        description: `Chain Hash: ${newest.recordHash.slice(0, 16)}... · ADD_MORE_NEVER_ERASE`,
      });
    } catch (err) {
      toast.error("ไม่สามารถลงทะเบียนโหนดได้", {
        description: err instanceof Error ? err.message : "ข้อมูลไม่ครบถ้วนหรือรหัสซ้ำ",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top 4-Column Telemetry & Registry KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Registered Nodes
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-white">
              {partners.length}
            </span>
            <span className="text-xs font-mono uppercase text-slate-400">
              Append-Only
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-emerald-400">
            ● ADD_MORE_NEVER_ERASE
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            UNESCO China Status
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-lg font-mono font-bold text-cyan-300 truncate">
              {unescoChinaNode ? unescoChinaNode.nodeCode : "PENDING"}
            </span>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {unescoChinaNode ? `SEQ=${unescoChinaNode.seq}` : ""}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-emerald-400">
            ● {unescoChinaNode ? "รับเข้าระบบแล้ว (Onboarded)" : "Not Registered"}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Chain Verification
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-lg font-mono font-bold tabular-nums ${
                chainCheck.valid ? "text-emerald-300" : "text-rose-400"
              }`}
            >
              {chainCheck.valid ? "VERIFIED" : "MISMATCH"}
            </span>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {chainCheck.checkedCount}/{partners.length} links
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400">
            FNV-1a-64 · SHA-256
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Epistemic Guardrail
          </div>
          <div className="mt-1.5 text-lg font-mono font-bold text-amber-300">
            SIM = TRUE
          </div>
          <div className="mt-1 text-xs font-mono text-amber-400">
            ▲ External UN Auth: UNVER · EXT_W=0
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Selected Node Record + Append-Only Onboarding Form */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left / Primary Anchor: Active Selected Partner Record (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
          {selectedPartner ? (
            <>
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                      <span>{selectedPartner.nodeCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">SEQ {selectedPartner.seq}</span>
                      <span aria-hidden="true">·</span>
                      <span>B24 {selectedPartner.b24Stamp}</span>
                      <span aria-hidden="true">·</span>
                      <span>Country {selectedPartner.countryCode}</span>
                    </div>
                    <h2 className="text-xl font-bold text-white tracking-tight text-balance">
                      {selectedPartner.thaiLabel}
                    </h2>
                    <p className="text-sm text-slate-300">
                      {selectedPartner.organizationName}
                    </p>
                  </div>

                  <div className="text-right font-mono text-xs shrink-0">
                    <div className="text-emerald-400 font-semibold">
                      ● {selectedPartner.status}
                    </div>
                    <div className="text-slate-400 mt-1">
                      {CATEGORY_LABELS[selectedPartner.category]}
                    </div>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-slate-300">
                  {selectedPartner.scopeSummary}
                </p>

                {/* Cryptographic Provenance Readout */}
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-2.5 font-mono text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="text-[11px] uppercase text-slate-500">
                        Onboarded Timestamp (UTC)
                      </div>
                      <div className="text-slate-200 tabular-nums mt-0.5">
                        {selectedPartner.onboardedAtIso}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase text-slate-500">
                        FNV-1a-64 Digest
                      </div>
                      <div className="text-cyan-300 tabular-nums mt-0.5 break-all">
                        {selectedPartner.fnv1a64Digest}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase text-slate-500">
                      SHA-256 / Chain Record Hash
                    </div>
                    <div className="text-emerald-300 tabular-nums mt-0.5 break-all">
                      {selectedPartner.recordHash}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase text-slate-500">
                      Previous Link Hash
                    </div>
                    <div className="text-slate-400 tabular-nums mt-0.5 break-all">
                      {selectedPartner.prevHash}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800 text-amber-300">
                    ▲ Epistemic Boundary: {selectedPartner.epistemicBoundary}
                  </div>
                </div>
              </div>

              {/* Action Bar */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => onEmitPartnerFrame(selectedPartner)}
                  className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Emit S.E.33 Sync Frame</span>
                </button>

                <button
                  type="button"
                  onClick={() => onTriggerKhandhaIntake(selectedPartner)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Brain className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Log Khandha Intake</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyReceipt(selectedPartner)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedId === selectedPartner.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{copiedId === selectedPartner.id ? "Copied Receipt" : "Copy Receipt"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleVerifyChainClick}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verify Chain</span>
                </button>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-sm text-slate-400">
              No partner node selected.
            </div>
          )}
        </div>

        {/* Right Column: Append-Only Onboarding Form (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="border-b border-slate-800 pb-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Globe2 className="w-4 h-4 text-cyan-400" />
                  <span>Onboard Partner Node</span>
                </h3>
                <span className="text-xs font-mono text-slate-400">Append-Only</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                เพิ่มหน่วยงานพันธมิตรใหม่ต่อท้ายบัญชี (ไม่ลบข้อมูลเดิมของ UNESCO China และ PEANYA)
              </p>
            </div>

            <form onSubmit={handleAppendSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="partner-node-code"
                    className="block text-slate-300 font-medium mb-1"
                  >
                    Node Code
                  </label>
                  <input
                    id="partner-node-code"
                    type="text"
                    required
                    value={nodeCode}
                    onChange={(e) => setNodeCode(e.target.value)}
                    placeholder="e.g. UNESCO-TH-002"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-country"
                    className="block text-slate-300 font-medium mb-1"
                  >
                    Country Code
                  </label>
                  <input
                    id="partner-country"
                    type="text"
                    maxLength={8}
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    placeholder="CN / TH / INTL"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono uppercase focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="partner-org-name"
                  className="block text-slate-300 font-medium mb-1"
                >
                  Organization Name (English)
                </label>
                <input
                  id="partner-org-name"
                  type="text"
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="e.g. UNESCO Regional Office Bangkok"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="partner-thai-label"
                    className="block text-slate-300 font-medium mb-1"
                  >
                    Display Label (TH / EN)
                  </label>
                  <input
                    id="partner-thai-label"
                    type="text"
                    value={thaiLabel}
                    onChange={(e) => setThaiLabel(e.target.value)}
                    placeholder="ชื่อหน่วยงานที่แสดงในระบบ"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-category"
                    className="block text-slate-300 font-medium mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="partner-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PartnerCategory)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500"
                  >
                    <option value="UNESCO_NODE">UNESCO Node</option>
                    <option value="CULTURAL_HERITAGE">Cultural Heritage</option>
                    <option value="SCIENTIFIC_LAB">Scientific Lab</option>
                    <option value="TELEMETRY_OBSERVER">Telemetry Observer</option>
                    <option value="CORE_ANCHOR">Core Anchor</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="partner-scope"
                  className="block text-slate-300 font-medium mb-1"
                >
                  Scope &amp; Governance Notes
                </label>
                <textarea
                  id="partner-scope"
                  rows={2}
                  value={scopeSummary}
                  onChange={(e) => setScopeSummary(e.target.value)}
                  placeholder="Non-clinical cultural/scientific telemetry exchange scope..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? "Saving..." : "Register Node"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportRegistryJson}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Bottom Tray: Append-Only Institutional Registry Ledger */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-cyan-400" />
              <span>Append-Only Partner Registry Ledger</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any row to inspect cryptographic provenance, Base24 stamp, or emit an S.E.33 sync frame.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Segmented Category Filter */}
            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg text-xs">
              {(
                [
                  { id: "ALL", label: "All" },
                  { id: "UNESCO_NODE", label: "UNESCO" },
                  { id: "CORE_ANCHOR", label: "Anchor" },
                  { id: "SCIENTIFIC_LAB", label: "Lab" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3 py-1 rounded-md font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                    categoryFilter === tab.id
                      ? "bg-slate-800 text-cyan-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter node code or name..."
                aria-label="Filter partner registry"
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono">
                <th className="py-2.5 pr-4">SEQ</th>
                <th className="py-2.5 pr-4">Node Code</th>
                <th className="py-2.5 pr-4">Organization</th>
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5 pr-4">B24</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Record Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredPartners.length > 0 ? (
                filteredPartners.map((row) => {
                  const isSelected = selectedPartner?.id === row.id;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedId(row.id)}
                      className={`cursor-pointer transition ${
                        isSelected ? "bg-cyan-500/10" : "hover:bg-slate-800/40"
                      }`}
                    >
                      <td className="py-3 pr-4 font-mono tabular-nums text-cyan-300 font-semibold">
                        #{row.seq}
                      </td>
                      <td className="py-3 pr-4 font-mono text-white font-semibold whitespace-nowrap">
                        {row.nodeCode}
                      </td>
                      <td className="py-3 pr-4 text-slate-200">
                        <div className="font-medium">{row.thaiLabel}</div>
                        <div className="text-[11px] text-slate-400">
                          {row.organizationName}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-mono text-slate-300 whitespace-nowrap">
                        {CATEGORY_LABELS[row.category]} · {row.countryCode}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                        {row.b24Stamp}
                      </td>
                      <td className="py-3 pr-4 font-mono whitespace-nowrap">
                        {row.status === "HOLD_REVIEW" ? (
                          <span className="text-amber-400 inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> HOLD_REVIEW
                          </span>
                        ) : (
                          <span className="text-emerald-400 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> {row.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {row.recordHash.slice(0, 16)}...
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No matching partner nodes found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
