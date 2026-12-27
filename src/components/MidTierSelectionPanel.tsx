import React, { useMemo, useState } from "react";
import {
  Users,
  ShieldCheck,
  CheckCircle2,
  Languages,
  Send,
  Brain,
  UserPlus,
  Download,
  Lock,
  PauseCircle,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import {
  computeMeritComposite,
  MID_TIER_QUALIFYING_THRESHOLD,
  MidTierOperatorRecord,
  MidTierOperatorStatus,
  MidTierRole,
  PersistedMidTierBundle,
  registerMidTierCandidate,
  updateMidTierOperatorStatus,
  verifyMidTierAuditChain,
  ZhThProficiency,
} from "../utils/midTierOperators";
import { InstitutionalPartnerNode } from "../utils/partnerRegistry";

interface MidTierSelectionPanelProps {
  partners: InstitutionalPartnerNode[];
  bundle: PersistedMidTierBundle;
  onBundleChange: (next: PersistedMidTierBundle) => void;
  onEmitOperatorFrame: (op: MidTierOperatorRecord) => void;
  onTriggerKhandhaIntake: (op: MidTierOperatorRecord) => void;
}

const ROLE_LABELS: Record<MidTierRole, string> = {
  BILINGUAL_LIAISON: "Bilingual Liaison (ประสานงาน จีน-ไทย)",
  TELEMETRY_COORDINATOR: "Telemetry Coordinator (ควบคุมสัญญาณ S.E.33)",
  QUALITY_REVIEWER: "Quality & CAPA Reviewer (ตรวจสอบคุณภาพ)",
  NODE_OPERATOR: "Node Operator (ผู้ดูแลโหนดเครือข่าย)",
};

const PROFICIENCY_LABELS: Record<ZhThProficiency, string> = {
  "ZH-TH_NATIVE_EQUIV": "ZH-TH Native-Equivalent (ทวิภาษาเชี่ยวชาญ)",
  "ZH-TH_PROFESSIONAL": "ZH-TH Professional (สื่อสารเทคนิคระดับวิชาชีพ)",
  "ZH-TH_WORKING": "ZH-TH Working (สื่อสารปฏิบัติงาน)",
};

export const MidTierSelectionPanel: React.FC<MidTierSelectionPanelProps> = ({
  partners,
  bundle,
  onBundleChange,
  onEmitOperatorFrame,
  onTriggerKhandhaIntake,
}) => {
  const [statusFilter, setStatusFilter] = useState<"ALL" | MidTierOperatorStatus>("ALL");
  const [isUpdating, setIsUpdating] = useState<boolean>(false);

  // Recruitment & Merit Evaluation Form State (Non-PII alias & functional rubric only)
  const [operatorCode, setOperatorCode] = useState<string>("");
  const [displayAlias, setDisplayAlias] = useState<string>("");
  const [thaiRoleTitle, setThaiRoleTitle] = useState<string>("");
  const [role, setRole] = useState<MidTierRole>("BILINGUAL_LIAISON");
  const [proficiency, setProficiency] = useState<ZhThProficiency>("ZH-TH_PROFESSIONAL");
  const [assignedNodeCode, setAssignedNodeCode] = useState<string>(
    partners.find((p) => p.nodeCode === "UNESCO-CN-001")?.nodeCode ?? "UNESCO-CN-001"
  );
  const [skillsInput, setSkillsInput] = useState<string>(
    "Chinese-Thai Translation, S.E.33 Telemetry, PDPA Zero-Store"
  );
  const [langScore, setLangScore] = useState<number>(88);
  const [techScore, setTechScore] = useState<number>(84);
  const [safetyScore, setSafetyScore] = useState<number>(92);
  const [autoSelectIfQualified, setAutoSelectIfQualified] = useState<boolean>(true);

  const liveCompositeScore = useMemo(
    () => computeMeritComposite(langScore, techScore, safetyScore),
    [langScore, techScore, safetyScore]
  );

  const auditCheck = useMemo(
    () => verifyMidTierAuditChain(bundle.auditChain),
    [bundle.auditChain]
  );

  const activeCount = bundle.operators.filter(
    (o) => o.status === "ACTIVE_MID_TIER"
  ).length;
  const candidateCount = bundle.operators.filter(
    (o) => o.status === "CANDIDATE_EVALUATION"
  ).length;

  const filteredOperators = useMemo(() => {
    if (statusFilter === "ALL") return bundle.operators;
    return bundle.operators.filter((o) => o.status === statusFilter);
  }, [bundle.operators, statusFilter]);

  const handleStatusTransition = async (
    op: MidTierOperatorRecord,
    nextStatus: MidTierOperatorStatus
  ) => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      const next = await updateMidTierOperatorStatus(
        bundle,
        op.operatorCode,
        nextStatus
      );
      onBundleChange(next);
      if (nextStatus === "ACTIVE_MID_TIER") {
        toast.success(`คัดเลือก ${op.operatorCode} เข้าระดับกลางสำเร็จ`, {
          description: `ZH-TH (${op.proficiency}) · Score ${op.meritComposite} · Node ${op.assignedNodeCode}`,
        });
      } else {
        toast.info(`ปรับสถานะ ${op.operatorCode} เป็น Hold Review แล้ว`);
      }
    } catch (err) {
      toast.error("ไม่สามารถปรับสถานะได้", {
        description: err instanceof Error ? err.message : "Validation error",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      const skills = skillsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const next = await registerMidTierCandidate(bundle, {
        operatorCode,
        displayAlias,
        thaiRoleTitle,
        role,
        proficiency,
        assignedNodeCode,
        skills,
        langScore,
        techScore,
        safetyScore,
        autoSelectIfQualified,
      });
      onBundleChange(next);
      const created = next.operators[next.operators.length - 1];
      setOperatorCode("");
      setDisplayAlias("");
      setThaiRoleTitle("");
      toast.success(
        created.status === "ACTIVE_MID_TIER"
          ? `คัดเลือก ${created.operatorCode} เข้าระบบระดับกลาง (จีน-ไทย) เรียบร้อย`
          : `ลงทะเบียนผู้สมัคร ${created.operatorCode} เข้าสู่การประเมินแล้ว`,
        {
          description: `Merit Score: ${created.meritComposite} · Node: ${created.assignedNodeCode}`,
        }
      );
    } catch (err) {
      toast.error("ลงทะเบียนไม่สำเร็จ", {
        description: err instanceof Error ? err.message : "Invalid input",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleVerifyChain = () => {
    if (auditCheck.valid) {
      toast.success("Mid-Tier Selection Audit Chain Verified", {
        description: auditCheck.reason,
      });
    } else {
      toast.error("Mid-Tier Chain Alert", {
        description: auditCheck.reason,
      });
    }
  };

  const handleExportJson = () => {
    const payload = {
      protocol: "EKADONIS-MID-TIER-ZH-TH-V1",
      governance: "MERIT_AND_LANGUAGE_ONLY | NO_ETHNICITY_FILTER | PII_ZERO_STORE=true",
      exportedAt: new Date().toISOString(),
      auditVerification: auditCheck,
      operators: bundle.operators,
      auditChain: bundle.auditChain,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ekadonis_mid_tier_zh_th_seq${bundle.auditChain.length}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported Mid-Tier ZH-TH Selection JSON");
  };

  return (
    <div className="space-y-6">
      {/* Top 4-Column Telemetry & Selection KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Active Mid-Tier (ZH-TH)
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-emerald-300">
              {activeCount}
            </span>
            <span className="text-xs font-mono uppercase text-slate-400">
              TIER_2_MID_INTERNAL
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-emerald-400">
            ● Bilingual Chinese–Thai Roles
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Pending Evaluation
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-amber-300">
              {candidateCount}
            </span>
            <span className="text-xs font-mono uppercase text-slate-400 tabular-nums">
              Threshold &ge; {MID_TIER_QUALIFYING_THRESHOLD}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400">
            Merit-Based Rubric (40/35/25)
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            RBAC Safety Guard
          </div>
          <div className="mt-1.5 text-lg font-mono font-bold text-cyan-300">
            MID-TIER SCOPED
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400">
            Safety Floor &amp; Ledger Erase: LOCKED
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Selection Audit Chain
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-lg font-mono font-bold tabular-nums ${
                auditCheck.valid ? "text-emerald-300" : "text-rose-400"
              }`}
            >
              {auditCheck.valid ? "VERIFIED" : "MISMATCH"}
            </span>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {auditCheck.checkedCount} events
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400">
            PII_ZERO_STORE=true · NO ETHNIC FILTER
          </div>
        </div>
      </section>

      {/* Main Split Console: Roster & Selection (7 cols) + Candidate Evaluation Form (5 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Mid-Tier Roster & Interactive Selection (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Languages className="w-4 h-4 text-cyan-400" />
                <span>Chinese–Thai (จีน-ไทย) Mid-Tier Internal Selection</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                คัดเลือกผู้ปฏิบัติงานระดับกลางจากทักษะภาษาจีน-ไทย ความเชี่ยวชาญ S.E.33 และมาตรฐานนิรภัย (ไม่เก็บข้อมูลเชื้อสาย/PII)
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg text-xs">
              {(
                [
                  { id: "ALL", label: "All" },
                  { id: "ACTIVE_MID_TIER", label: "Active" },
                  { id: "CANDIDATE_EVALUATION", label: "Candidates" },
                  { id: "HOLD_REVIEW", label: "Hold" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1 rounded-md font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                    statusFilter === tab.id
                      ? "bg-slate-800 text-cyan-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredOperators.length > 0 ? (
              filteredOperators.map((op) => {
                const isActive = op.status === "ACTIVE_MID_TIER";
                const isCandidate = op.status === "CANDIDATE_EVALUATION";
                const canQualify = op.meritComposite >= MID_TIER_QUALIFYING_THRESHOLD;

                return (
                  <div
                    key={op.id}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                          <span className="text-cyan-300 font-semibold">
                            {op.operatorCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{op.languagePair}</span>
                          <span aria-hidden="true">·</span>
                          <span>Node {op.assignedNodeCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>B24 {op.b24Stamp}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-white">
                          {op.thaiRoleTitle}
                        </h3>
                        <div className="text-xs text-slate-400">
                          {op.displayAlias} · {PROFICIENCY_LABELS[op.proficiency]}
                        </div>
                      </div>

                      <div className="text-right font-mono text-xs shrink-0">
                        <div
                          className={`font-semibold ${
                            isActive
                              ? "text-emerald-400"
                              : isCandidate
                                ? "text-amber-300"
                                : "text-slate-400"
                          }`}
                        >
                          {isActive
                            ? "● ACTIVE_MID_TIER"
                            : isCandidate
                              ? "▲ CANDIDATE_EVALUATION"
                              : "■ HOLD_REVIEW"}
                        </div>
                        <div className="text-slate-300 tabular-nums mt-1">
                          Merit Score: <strong>{op.meritComposite.toFixed(1)}</strong> / 100
                        </div>
                      </div>
                    </div>

                    {/* Score & Skill Breakdown */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-[11px] font-mono">
                      <div className="text-slate-300 tabular-nums">
                        ZH-TH Language: <span className="text-cyan-300">{op.langScore}</span>
                      </div>
                      <div className="text-slate-300 tabular-nums">
                        Technical S.E.33: <span className="text-emerald-300">{op.techScore}</span>
                      </div>
                      <div className="text-slate-300 tabular-nums">
                        Safety &amp; PDPA: <span className="text-amber-300">{op.safetyScore}</span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-400">
                      Competencies: {op.skills.join(" · ")}
                    </div>

                    {/* RBAC Boundary + Action Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1.5">
                        <Lock className="w-3 h-3 text-slate-500" />
                        <span>Safety Floor &amp; Ledger Erase Locked</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!isActive && (
                          <button
                            type="button"
                            disabled={isUpdating || !canQualify}
                            onClick={() =>
                              handleStatusTransition(op, "ACTIVE_MID_TIER")
                            }
                            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                            title={
                              canQualify
                                ? "Select qualified candidate into mid-tier internal operations"
                                : `Requires score >= ${MID_TIER_QUALIFYING_THRESHOLD}`
                            }
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>คัดเลือกเข้าระดับกลาง</span>
                          </button>
                        )}

                        {isActive && (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleStatusTransition(op, "HOLD_REVIEW")}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <PauseCircle className="w-3.5 h-3.5" />
                            <span>Hold Review</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onEmitOperatorFrame(op)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Emit S.E.33</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onTriggerKhandhaIntake(op)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Brain className="w-3.5 h-3.5 text-indigo-400" />
                          <span>Khandha Log</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-10 text-center text-sm text-slate-400">
                No operators match the selected status filter.
              </div>
            )}
          </div>
        </div>

        {/* Right: Register & Evaluate New Chinese-Thai Mid-Tier Role (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="border-b border-slate-800 pb-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-emerald-400" />
                  <span>Evaluate &amp; Select ZH-TH Slot</span>
                </h3>
                <span className="text-xs font-mono text-slate-400">TIER_2_MID</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                ประเมินคุณสมบัติและทักษะภาษาจีน-ไทย เพื่อรับเข้าปฏิบัติงานระดับกลาง (ไม่เก็บชื่อจริงหรือข้อมูลเชื้อสาย)
              </p>
            </div>

            <form onSubmit={handleRegisterSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="mid-op-code"
                    className="block text-slate-300 font-medium mb-1"
                  >
                    Slot / Operator Code
                  </label>
                  <input
                    id="mid-op-code"
                    type="text"
                    required
                    value={operatorCode}
                    onChange={(e) => setOperatorCode(e.target.value)}
                    placeholder="e.g. OP-MID-CNTH-004"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="mid-op-alias"
                    className="block text-slate-300 font-medium mb-1"
                  >
                    Non-PII Callsign
                  </label>
                  <input
                    id="mid-op-alias"
                    type="text"
                    required
                    value={displayAlias}
                    onChange={(e) => setDisplayAlias(e.target.value)}
                    placeholder="e.g. ZH-TH Coordinator D"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="mid-op-thai-title"
                  className="block text-slate-300 font-medium mb-1"
                >
                  Role Title (TH / EN)
                </label>
                <input
                  id="mid-op-thai-title"
                  type="text"
                  value={thaiRoleTitle}
                  onChange={(e) => setThaiRoleTitle(e.target.value)}
                  placeholder="ผู้ประสานงานทวิภาษา จีน-ไทย ระดับกลาง"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="mid-op-role"
                    className="block text-slate-300 font-medium mb-1"
                  >
                    Internal Mid-Tier Role
                  </label>
                  <select
                    id="mid-op-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as MidTierRole)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500"
                  >
                    {Object.entries(ROLE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="mid-op-node"
                    className="block text-slate-300 font-medium mb-1"
                  >
                    Assigned System Node
                  </label>
                  <select
                    id="mid-op-node"
                    value={assignedNodeCode}
                    onChange={(e) => setAssignedNodeCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                  >
                    {partners.map((p) => (
                      <option key={p.id} value={p.nodeCode}>
                        {p.nodeCode} ({p.countryCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="mid-op-prof"
                  className="block text-slate-300 font-medium mb-1"
                >
                  Chinese–Thai (ZH-TH) Language Proficiency
                </label>
                <select
                  id="mid-op-prof"
                  value={proficiency}
                  onChange={(e) =>
                    setProficiency(e.target.value as ZhThProficiency)
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500"
                >
                  {Object.entries(PROFICIENCY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="mid-op-skills"
                  className="block text-slate-300 font-medium mb-1"
                >
                  Functional Skills (comma-separated)
                </label>
                <input
                  id="mid-op-skills"
                  type="text"
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              {/* Objective Merit Rubric Sliders */}
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2.5">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-slate-300">Objective Merit Score</span>
                  <span
                    className={`font-bold tabular-nums ${
                      liveCompositeScore >= MID_TIER_QUALIFYING_THRESHOLD
                        ? "text-emerald-300"
                        : "text-amber-300"
                    }`}
                  >
                    {liveCompositeScore.toFixed(1)} / 100
                  </span>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>ZH-TH Bilingual Fluency (40%)</span>
                    <span className="font-mono tabular-nums text-cyan-300">{langScore}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={langScore}
                    onChange={(e) => setLangScore(Number(e.target.value))}
                    aria-label="ZH-TH Language Score"
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>S.E.33 Technical Readiness (35%)</span>
                    <span className="font-mono tabular-nums text-emerald-300">{techScore}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={techScore}
                    onChange={(e) => setTechScore(Number(e.target.value))}
                    aria-label="Technical Readiness Score"
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Safety &amp; PDPA Zero-Store Compliance (25%)</span>
                    <span className="font-mono tabular-nums text-amber-300">{safetyScore}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={safetyScore}
                    onChange={(e) => setSafetyScore(Number(e.target.value))}
                    aria-label="Safety Compliance Score"
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <label className="flex items-center gap-2 text-[11px] text-slate-300 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSelectIfQualified}
                    onChange={(e) => setAutoSelectIfQualified(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  <span>
                    Auto-select to Active Mid-Tier if score &ge;{" "}
                    {MID_TIER_QUALIFYING_THRESHOLD}
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isUpdating ? "Saving..." : "Register & Evaluate"}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleVerifyChain}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verify</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Bottom Tray: Append-Only Mid-Tier Selection Audit Chain */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-400" />
              <span>Append-Only Mid-Tier Selection Audit Ledger</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              ประวัติการประเมินและคัดเลือกบุคลากรทวิภาษา จีน-ไทย ระดับกลาง (ADD_MORE_NEVER_ERASE)
            </p>
          </div>
          <div className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
            {auditCheck.valid ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            )}
            <span>{auditCheck.reason}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono">
                <th className="py-2.5 pr-4">SEQ</th>
                <th className="py-2.5 pr-4">Event</th>
                <th className="py-2.5 pr-4">Operator Code</th>
                <th className="py-2.5 pr-4">Node</th>
                <th className="py-2.5 pr-4">Score</th>
                <th className="py-2.5 pr-4">B24</th>
                <th className="py-2.5">Chain Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {bundle.auditChain
                .slice()
                .reverse()
                .map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-800/40">
                    <td className="py-3 pr-4 font-mono tabular-nums text-cyan-300 font-semibold">
                      #{evt.seq}
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-200">
                      {evt.eventType}
                    </td>
                    <td className="py-3 pr-4 font-mono text-white font-semibold">
                      {evt.operatorCode}
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-300">
                      {evt.assignedNodeCode}
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-emerald-300">
                      {evt.meritComposite.toFixed(1)}
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-slate-400">
                      {evt.b24Stamp}
                    </td>
                    <td className="py-3 font-mono tabular-nums text-slate-400">
                      {evt.recordHash.slice(0, 16)}...
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
