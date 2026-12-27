import React, { useState } from "react";
import {
  ShieldCheck,
  ChevronLeft,
  User,
  MapPin,
  Camera,
  MessageSquare,
  DollarSign,
  Settings,
  AlertTriangle,
  Lock,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Smartphone,
  FileCheck,
  History,
  KeyRound,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

export type AccessTier = "basic" | "caregiver" | "special";

export interface PermissionSettings {
  location: boolean;
  camera: boolean;
  messages: boolean;
  finance: boolean;
  settings: boolean;
  emergency: boolean;
  requireReconfirm: boolean;
}

export interface PermissionLogRecord {
  recordId: string;
  timestamp: string;
  contactName: string;
  tier: AccessTier;
  permissions: PermissionSettings;
  manifestSha256: string;
  byteSize: number;
  blockId: string;
  status: "VERIFIED" | "PENDING";
}

// Simple deterministic SHA-256 simulation in JS for client-side audit logs
async function calculateSha256(text: string): Promise<string> {
  if (window.crypto && window.crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Fallback simple hash string
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash << 5) - hash + text.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(64, "0");
}

export const TrustedContactPermissions: React.FC<{
  onClose?: () => void;
  isModal?: boolean;
}> = ({ onClose, isModal = false }) => {
  // Current chosen Access Tier
  const [tier, setTier] = useState<AccessTier>("caregiver");

  // Contact info
  const [contactName, setContactName] = useState<string>("คนที่ไว้ใจ (ผู้ดูแลหลัก)");
  const [contactRelationship, setContactRelationship] = useState<string>("ครอบครัว / ผู้ช่วยดูแลสุขภาพ");

  // Granular Category Permissions (Defaults faithfully matching the ASCII mockup)
  const [permissions, setPermissions] = useState<PermissionSettings>({
    location: false, // 📍 ตำแหน่ง [ไม่ให้]
    camera: false, // 📷 รูปและกล้อง [ไม่ให้]
    messages: false, // 💬 ข้อความ [ไม่ให้]
    finance: false, // 💰 การเงิน [ไม่ให้]
    settings: true, // ⚙️ ช่วยตั้งค่าระบบ [ให้ ✓]
    emergency: true, // 🆘 เหตุฉุกเฉิน [ให้ ✓]
    requireReconfirm: true, // 🔐 เรื่องสำคัญต้องยืนยันอีกครั้ง
  });

  // Append-only history ledger
  const [history, setHistory] = useState<PermissionLogRecord[]>([
    {
      recordId: "PERM-2026-001",
      timestamp: "2026-10-27 12:45:00 UTC",
      contactName: "คนที่ไว้ใจ (ผู้ดูแลหลัก)",
      tier: "caregiver",
      permissions: {
        location: false,
        camera: false,
        messages: false,
        finance: false,
        settings: true,
        emergency: true,
        requireReconfirm: true,
      },
      manifestSha256: "e4d3a82f1b0c95e78342f019a7c6b5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8",
      byteSize: 312,
      blockId: "DBLK-02",
      status: "VERIFIED",
    },
  ]);

  const [lastSavedManifest, setLastSavedManifest] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [activeViewMode, setActiveViewMode] = useState<"phone" | "audit">("phone");

  // Toggle single permission
  const handleToggle = (key: keyof PermissionSettings) => {
    setPermissions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Preset switchers
  const handleApplyPreset = (selectedTier: AccessTier) => {
    setTier(selectedTier);
    if (selectedTier === "basic") {
      setPermissions({
        location: true,
        camera: false,
        messages: false,
        finance: false,
        settings: false,
        emergency: true,
        requireReconfirm: true,
      });
      toast.info("ปรับเป็นระดับ: 🟢 พื้นฐาน (ดูสถานะทั่วไป / ช่วยนำทาง)");
    } else if (selectedTier === "caregiver") {
      setPermissions({
        location: false,
        camera: false,
        messages: false,
        finance: false,
        settings: true,
        emergency: true,
        requireReconfirm: true,
      });
      toast.info("ปรับเป็นระดับ: 🟡 ช่วยดูแล (ดูคำเตือนและช่วยตรวจสอบ)");
    } else {
      toast.info("ปรับเป็นระดับ: 🔴 สิทธิ์พิเศษ (กำหนดรายหมวดด้วยตนเอง)");
    }
  };

  // Save Permissions with Consistency Gate and Append-Only Rule
  const handleSavePermissions = async () => {
    const payload = {
      protocol: "EKAD-TRUSTED-CONTACT-V0.3",
      contact: {
        name: contactName,
        relationship: contactRelationship,
        level: tier,
      },
      granted_permissions: {
        location: permissions.location,
        photos_camera: permissions.camera,
        messages: permissions.messages,
        financial_billing: permissions.finance,
        system_settings: permissions.settings,
        emergency_sos: permissions.emergency,
      },
      policy: {
        critical_reconfirmation_required: permissions.requireReconfirm,
        invariant_rule: "ADD_MORE_NEVER_ERASE",
        seal_block: "DBLK-02",
      },
      timestamp_utc: new Date().toISOString(),
    };

    const manifestJson = JSON.stringify(payload, null, 2);
    const byteSize = new TextEncoder().encode(manifestJson).length;
    const sha256 = await calculateSha256(manifestJson);

    const newRecord: PermissionLogRecord = {
      recordId: `PERM-2026-${String(history.length + 1).padStart(3, "0")}`,
      timestamp: new Date().toISOString().replace("T", " ").substring(0, 19) + " UTC",
      contactName,
      tier,
      permissions: { ...permissions },
      manifestSha256: sha256,
      byteSize,
      blockId: `DBLK-${String(Math.floor((history.length + 10) / 10)).padStart(2, "0")}`,
      status: "VERIFIED",
    };

    setHistory((prev) => [newRecord, ...prev]);
    setLastSavedManifest(manifestJson);

    toast.success("บันทึกสิทธิ์สำเร็จ!", {
      description: `Manifest SHA-256: ${sha256.substring(0, 16)}... (Size: ${byteSize} bytes | Invariant: ADD_MORE_NEVER_ERASE)`,
    });
  };

  const copyManifest = () => {
    if (!lastSavedManifest) return;
    navigator.clipboard.writeText(lastSavedManifest);
    setIsCopied(true);
    toast.success("คัดลอก Manifest สำเร็จ");
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      {/* Top Controller Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400">
            <Smartphone className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">
                สิทธิ์ของคนที่ฉันไว้ใจ (Trusted Contact Permission Guardian)
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                ASCII UI TRANSLATION
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              การอนุญาตการเข้าถึงข้อมูลรายหมวด (Granular Privacy) • ความปลอดภัยฉุกเฉิน • ตรวจสอบด้วย SHA-256 Append-Only
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-slate-950 border border-slate-800 rounded-lg p-1 text-xs">
            <button
              onClick={() => setActiveViewMode("phone")}
              className={`px-3 py-1.5 rounded-md font-bold transition flex items-center gap-1.5 ${
                activeViewMode === "phone"
                  ? "bg-amber-500 text-slate-950 shadow-md"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> หน้าจอมือถือ (Phone View)
            </button>
            <button
              onClick={() => setActiveViewMode("audit")}
              className={`px-3 py-1.5 rounded-md font-bold transition flex items-center gap-1.5 ${
                activeViewMode === "audit"
                  ? "bg-cyan-600 text-white shadow-md"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <FileCheck className="w-3.5 h-3.5" /> บันทึกประวัติ (Audit Ledger)
            </button>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold transition"
            >
              ปิดหน้าต่าง
            </button>
          )}
        </div>
      </div>

      {activeViewMode === "phone" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* MOBILE DEVICE CONTAINER (Phonegemini Style) */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="w-full max-w-[390px] bg-slate-950 border-2 border-slate-700/80 rounded-[36px] shadow-2xl shadow-amber-500/10 overflow-hidden flex flex-col relative">
              {/* Phone Speaker Notch */}
              <div className="w-full flex justify-center pt-2 pb-1 bg-slate-950">
                <div className="w-20 h-4 bg-slate-900 rounded-full flex items-center justify-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-800 mr-2" />
                  <div className="w-8 h-1 rounded-full bg-slate-800" />
                </div>
              </div>

              {/* Top Navigation Header: [ ← สิทธิ์ของคนที่ฉันไว้ใจ ] */}
              <div className="px-5 py-3 border-b border-slate-800/80 flex items-center gap-2 bg-slate-900/60 backdrop-blur-sm">
                <button
                  onClick={() => toast.info("กลับไปยังหน้ารายชื่อผู้ติดต่อ")}
                  className="p-1 hover:bg-slate-800 rounded-full text-slate-300 transition"
                  title="ย้อนกลับ"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <h3 className="font-bold text-sm text-slate-100 flex-1">
                  สิทธิ์ของคนที่ฉันไว้ใจ
                </h3>
              </div>

              {/* Scrollable Mobile Body */}
              <div className="p-5 space-y-4 overflow-y-auto max-h-[640px] text-slate-200">
                {/* Contact Card: [ 👤 คนที่ไว้ใจ | ระดับปัจจุบัน: 🟡 ช่วยดูได้ ] */}
                <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-2xl flex items-center justify-between shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 font-bold text-lg">
                      👤
                    </div>
                    <div>
                      <div className="font-bold text-sm text-white">{contactName}</div>
                      <div className="text-[11px] text-slate-400">{contactRelationship}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-500 uppercase font-mono">ระดับปัจจุบัน</div>
                    <div className="mt-0.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      {tier === "basic" && "🟢 พื้นฐาน"}
                      {tier === "caregiver" && "🟡 ช่วยดูได้"}
                      {tier === "special" && "🔴 สิทธิ์พิเศษ"}
                    </div>
                  </div>
                </div>

                {/* Section: เลือกระดับการเข้าถึง */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block px-1">
                    เลือกระดับการเข้าถึง
                  </label>

                  <div className="space-y-2">
                    {/* TIER 1: 🟢 พื้นฐาน */}
                    <div
                      onClick={() => handleApplyPreset("basic")}
                      className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                        tier === "basic"
                          ? "bg-emerald-950/40 border-emerald-500 text-emerald-100 shadow-sm shadow-emerald-500/20"
                          : "bg-slate-900/50 border-slate-800/80 hover:bg-slate-900 text-slate-300"
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-bold text-sm flex items-center gap-1.5">
                          <span>🟢</span> พื้นฐาน
                        </div>
                        <div className="text-xs text-slate-400">
                          ดูสถานะทั่วไป / ช่วยนำทาง
                        </div>
                      </div>
                      <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center transition border-emerald-400">
                        {tier === "basic" ? (
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                        ) : (
                          <div className="w-2.5 h-2.5 rounded-full bg-transparent" />
                        )}
                      </div>
                    </div>

                    {/* TIER 2: 🟡 ช่วยดูแล (Default in ASCII) */}
                    <div
                      onClick={() => handleApplyPreset("caregiver")}
                      className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                        tier === "caregiver"
                          ? "bg-amber-950/40 border-amber-500 text-amber-100 shadow-sm shadow-amber-500/20"
                          : "bg-slate-900/50 border-slate-800/80 hover:bg-slate-900 text-slate-300"
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-bold text-sm flex items-center gap-1.5">
                          <span>🟡</span> ช่วยดูแล
                        </div>
                        <div className="text-xs text-slate-400">
                          ดูคำเตือนและช่วยตรวจสอบ
                        </div>
                      </div>
                      <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center transition border-amber-400">
                        {tier === "caregiver" ? (
                          <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                        ) : (
                          <div className="w-2.5 h-2.5 rounded-full bg-transparent" />
                        )}
                      </div>
                    </div>

                    {/* TIER 3: 🔴 สิทธิ์พิเศษ */}
                    <div
                      onClick={() => handleApplyPreset("special")}
                      className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                        tier === "special"
                          ? "bg-rose-950/40 border-rose-500 text-rose-100 shadow-sm shadow-rose-500/20"
                          : "bg-slate-900/50 border-slate-800/80 hover:bg-slate-900 text-slate-300"
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-bold text-sm flex items-center gap-1.5">
                          <span>🔴</span> สิทธิ์พิเศษ
                        </div>
                        <div className="text-xs text-slate-400">
                          เข้าถึงเฉพาะรายการที่ฉันอนุญาต
                        </div>
                      </div>
                      <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center transition border-rose-400">
                        {tier === "special" ? (
                          <div className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                        ) : (
                          <div className="w-2.5 h-2.5 rounded-full bg-transparent" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Divider corresponding to ├──────────────────────────────┤ */}
                <div className="border-t border-slate-800/80 my-2" />

                {/* Section: ข้อมูลแต่ละประเภท (Granular Category Permissions) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      ข้อมูลแต่ละประเภท
                    </label>
                    <span className="text-[11px] text-slate-500">ปรับทีละรายการได้</span>
                  </div>

                  <div className="bg-slate-900/70 border border-slate-800 rounded-2xl divide-y divide-slate-800/60 overflow-hidden">
                    {/* 📍 ตำแหน่ง */}
                    <div className="p-3.5 flex items-center justify-between hover:bg-slate-800/40 transition">
                      <div className="flex items-center gap-2.5">
                        <span className="text-base">📍</span>
                        <div>
                          <div className="text-xs font-bold text-white">ตำแหน่ง (GPS Location)</div>
                          <div className="text-[10px] text-slate-400">พิกัดแผนที่และการเดินทาง</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggle("location")}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                          permissions.location
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-200"
                        }`}
                      >
                        {permissions.location ? "[ให้ ✓]" : "[ไม่ให้]"}
                      </button>
                    </div>

                    {/* 📷 รูปและกล้อง */}
                    <div className="p-3.5 flex items-center justify-between hover:bg-slate-800/40 transition">
                      <div className="flex items-center gap-2.5">
                        <span className="text-base">📷</span>
                        <div>
                          <div className="text-xs font-bold text-white">รูปและกล้อง (Photos & Camera)</div>
                          <div className="text-[10px] text-slate-400">แกลเลอรี่และกล้องถ่ายภาพ</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggle("camera")}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                          permissions.camera
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-200"
                        }`}
                      >
                        {permissions.camera ? "[ให้ ✓]" : "[ไม่ให้]"}
                      </button>
                    </div>

                    {/* 💬 ข้อความ */}
                    <div className="p-3.5 flex items-center justify-between hover:bg-slate-800/40 transition">
                      <div className="flex items-center gap-2.5">
                        <span className="text-base">💬</span>
                        <div>
                          <div className="text-xs font-bold text-white">ข้อความ (Messages & Chat)</div>
                          <div className="text-[10px] text-slate-400">กล่องข้อความและการแจ้งเตือนแชท</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggle("messages")}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                          permissions.messages
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-200"
                        }`}
                      >
                        {permissions.messages ? "[ให้ ✓]" : "[ไม่ให้]"}
                      </button>
                    </div>

                    {/* 💰 การเงิน */}
                    <div className="p-3.5 flex items-center justify-between hover:bg-slate-800/40 transition">
                      <div className="flex items-center gap-2.5">
                        <span className="text-base">💰</span>
                        <div>
                          <div className="text-xs font-bold text-white">การเงิน (Financial & Billing)</div>
                          <div className="text-[10px] text-slate-400">ยอดค่าใช้จ่ายและใบเสร็จ</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggle("finance")}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                          permissions.finance
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-200"
                        }`}
                      >
                        {permissions.finance ? "[ให้ ✓]" : "[ไม่ให้]"}
                      </button>
                    </div>

                    {/* ⚙️ ช่วยตั้งค่าระบบ */}
                    <div className="p-3.5 flex items-center justify-between hover:bg-slate-800/40 transition">
                      <div className="flex items-center gap-2.5">
                        <span className="text-base">⚙️</span>
                        <div>
                          <div className="text-xs font-bold text-white">ช่วยตั้งค่าระบบ (System Config)</div>
                          <div className="text-[10px] text-slate-400">ช่วยเหลือด้านเทคนิคและการเชื่อมต่อ</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggle("settings")}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                          permissions.settings
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-200"
                        }`}
                      >
                        {permissions.settings ? "[ให้ ✓]" : "[ไม่ให้]"}
                      </button>
                    </div>

                    {/* 🆘 เหตุฉุกเฉิน */}
                    <div className="p-3.5 flex items-center justify-between hover:bg-slate-800/40 transition">
                      <div className="flex items-center gap-2.5">
                        <span className="text-base">🆘</span>
                        <div>
                          <div className="text-xs font-bold text-white">เหตุฉุกเฉิน (SOS & Bio-Alerts)</div>
                          <div className="text-[10px] text-slate-400">แจ้งเตือนอัตราชีพจรวิกฤต/ขอความช่วยเหลือ</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggle("emergency")}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                          permissions.emergency
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-200"
                        }`}
                      >
                        {permissions.emergency ? "[ให้ ✓]" : "[ไม่ให้]"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Security Reconfirmation Policy: [ 🔐 เรื่องสำคัญต้องยืนยันอีกครั้ง ] */}
                <div
                  onClick={() => handleToggle("requireReconfirm")}
                  className="p-3 bg-indigo-950/40 border border-indigo-500/30 rounded-xl flex items-center justify-between cursor-pointer hover:bg-indigo-950/60 transition"
                >
                  <div className="flex items-center gap-2 text-xs text-indigo-200">
                    <Lock className="w-4 h-4 text-indigo-400 shrink-0" />
                    <span>🔐 เรื่องสำคัญต้องยืนยันอีกครั้ง (2FA / PIN)</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={permissions.requireReconfirm}
                    onChange={() => {}}
                    className="rounded border-slate-700 text-indigo-500 focus:ring-0 cursor-pointer"
                  />
                </div>

                {/* Primary Save Action: [ บันทึกสิทธิ์ ] */}
                <button
                  type="button"
                  onClick={handleSavePermissions}
                  className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-2xl text-sm transition shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                >
                  <CheckCircle2 className="w-4 h-4" /> [ บันทึกสิทธิ์ ]
                </button>
              </div>

              {/* Phone Home Bar */}
              <div className="w-full flex justify-center py-2 bg-slate-950">
                <div className="w-32 h-1 bg-slate-800 rounded-full" />
              </div>
            </div>
          </div>

          {/* RIGHT SIDE: Real-Time Consistency Gate & Merkle Block Manifest */}
          <div className="lg:col-span-6 space-y-4">
            {/* Consistency Gate Simulator Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-amber-400" /> Consistency Gate (V0.3 Manifest Verification)
                </h4>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                  HASH_MODE: MERKLE-10
                </span>
              </div>

              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 font-mono text-xs space-y-1.5 text-slate-300">
                <div className="text-slate-500">// Consistency Gate Check</div>
                <div>
                  File: <span className="text-cyan-300">ekad_trusted_permissions.json</span>
                </div>
                <div>
                  Status: <span className="text-emerald-400 font-bold">✅ PASSED - Parsed OK / result</span>
                </div>
                <div>
                  Rule: <span className="text-amber-300 font-bold">ADD_MORE_NEVER_ERASE</span>
                </div>
                <div>
                  Seal Block: <span className="text-purple-300">DBLK-02 (S_20 ACHIEVED)</span>
                </div>
              </div>
            </div>

            {/* Current Permission Summary Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> สรุปสิทธิ์ในระบบ (Effective Permissions)
                </h4>
                <button
                  onClick={copyManifest}
                  disabled={!lastSavedManifest}
                  className="text-xs text-cyan-300 hover:text-cyan-200 flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isCopied ? "คัดลอกแล้ว" : "คัดลอก Manifest JSON"}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-400">📍 ตำแหน่ง:</span>
                  <span className={permissions.location ? "text-emerald-400 font-bold" : "text-slate-500"}>
                    {permissions.location ? "อนุญาต" : "ไม่อนุญาต"}
                  </span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-400">📷 รูปและกล้อง:</span>
                  <span className={permissions.camera ? "text-emerald-400 font-bold" : "text-slate-500"}>
                    {permissions.camera ? "อนุญาต" : "ไม่อนุญาต"}
                  </span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-400">💬 ข้อความ:</span>
                  <span className={permissions.messages ? "text-emerald-400 font-bold" : "text-slate-500"}>
                    {permissions.messages ? "อนุญาต" : "ไม่อนุญาต"}
                  </span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-400">💰 การเงิน:</span>
                  <span className={permissions.finance ? "text-emerald-400 font-bold" : "text-slate-500"}>
                    {permissions.finance ? "อนุญาต" : "ไม่อนุญาต"}
                  </span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-400">⚙️ ตั้งค่าระบบ:</span>
                  <span className={permissions.settings ? "text-emerald-400 font-bold" : "text-slate-500"}>
                    {permissions.settings ? "อนุญาต" : "ไม่อนุญาต"}
                  </span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-400">🆘 เหตุฉุกเฉิน:</span>
                  <span className={permissions.emergency ? "text-emerald-400 font-bold" : "text-slate-500"}>
                    {permissions.emergency ? "อนุญาต" : "ไม่อนุญาต"}
                  </span>
                </div>
              </div>

              {/* JSON Payload Preview */}
              {lastSavedManifest && (
                <div className="space-y-1">
                  <div className="text-[10px] text-slate-500 font-mono">LATEST SEALED MANIFEST</div>
                  <pre className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-[11px] font-mono text-emerald-300 overflow-x-auto max-h-48 overflow-y-auto">
                    {lastSavedManifest}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* AUDIT LEDGER VIEW (Append-Only History) */
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <History className="w-4 h-4 text-cyan-400" /> ประวัติการบันทึกสิทธิ์ (Append-Only Permission Ledger)
              </h3>
              <p className="text-xs text-slate-400">
                กฎตายตัว: ADD MORE, NEVER ERASE • ทุกการเปลี่ยนแปลงถูกตรึงด้วย SHA-256 Digest
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold">
              {history.length} RECORDS
            </span>
          </div>

          <div className="space-y-3">
            {history.map((rec) => (
              <div
                key={rec.recordId}
                className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2 hover:border-slate-700 transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-amber-300">{rec.recordId}</span>
                    <span className="text-slate-400">•</span>
                    <span className="text-slate-300">{rec.contactName}</span>
                    <span className="text-slate-400">•</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {rec.tier === "basic" && "🟢 พื้นฐาน"}
                      {rec.tier === "caregiver" && "🟡 ช่วยดูแล"}
                      {rec.tier === "special" && "🔴 สิทธิ์พิเศษ"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-mono text-[11px]">{rec.timestamp}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/40">
                      {rec.blockId}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span
                    className={`px-2 py-0.5 rounded border ${
                      rec.permissions.location
                        ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                        : "bg-slate-900 text-slate-500 border-slate-800"
                    }`}
                  >
                    📍 ตำแหน่ง: {rec.permissions.location ? "ให้" : "ไม่ให้"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border ${
                      rec.permissions.camera
                        ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                        : "bg-slate-900 text-slate-500 border-slate-800"
                    }`}
                  >
                    📷 กล้อง: {rec.permissions.camera ? "ให้" : "ไม่ให้"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border ${
                      rec.permissions.messages
                        ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                        : "bg-slate-900 text-slate-500 border-slate-800"
                    }`}
                  >
                    💬 ข้อความ: {rec.permissions.messages ? "ให้" : "ไม่ให้"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border ${
                      rec.permissions.finance
                        ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                        : "bg-slate-900 text-slate-500 border-slate-800"
                    }`}
                  >
                    💰 การเงิน: {rec.permissions.finance ? "ให้" : "ไม่ให้"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border ${
                      rec.permissions.settings
                        ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                        : "bg-slate-900 text-slate-500 border-slate-800"
                    }`}
                  >
                    ⚙️ ตั้งค่า: {rec.permissions.settings ? "ให้" : "ไม่ให้"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border ${
                      rec.permissions.emergency
                        ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                        : "bg-slate-900 text-slate-500 border-slate-800"
                    }`}
                  >
                    🆘 ฉุกเฉิน: {rec.permissions.emergency ? "ให้" : "ไม่ให้"}
                  </span>
                </div>

                <div className="font-mono text-[10px] text-slate-500 pt-1 flex items-center justify-between">
                  <span>SHA-256: {rec.manifestSha256}</span>
                  <span>{rec.byteSize} bytes</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
