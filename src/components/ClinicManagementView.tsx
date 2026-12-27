import React, { useState } from "react";
import {
  Building2,
  Users,
  Calendar,
  Receipt,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Phone,
  FileText,
  Plus,
  Download,
  Copy,
  Check,
  CreditCard,
  UserCheck,
  DollarSign,
  AlertCircle,
  Hash,
  Stethoscope,
  Activity,
  AlertTriangle,
  Sparkles,
  HeartPulse,
  Info,
  ShieldAlert,
  FlaskConical,
  Brain,
} from "lucide-react";
import { toast } from "sonner";
import { TrustedContactPermissions } from "./TrustedContactPermissions";
import { DualTrustOpticalLab } from "./DualTrustOpticalLab";
import { KhandhaLoopMonitor } from "./KhandhaLoopMonitor";
import { KhandhaLoopState, KhandhaTelemetryInput } from "../utils/khandhaLoop";

interface StaffMember {
  staffId: string;
  role: string;
  name: string;
  licenseNo?: string;
  accessLevel: string;
  color: string;
}

interface Appointment {
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  doctorId: string;
  appointmentDate: string;
  appointmentTime: string;
  appointmentType: "CONSULTATION" | "FOLLOW_UP" | "TREATMENT" | "PROCEDURE";
  reason: string;
  status: "SCHEDULED" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  createdBy: string;
}

interface BillingRecord {
  invoiceNo: string;
  appointmentId: string;
  invoiceDate: string;
  consultationFee: number;
  procedureFee: number;
  labDiagnosticFee: number;
  medicationFee: number;
  suppliesFee: number;
  discount: number;
  vatRate: number; // e.g. 0.07 (7%)
  insuranceCoverage: number;
  paymentMethod: "CASH" | "PROMPTPAY" | "TRANSFER" | "CARD" | "INSURANCE";
  paymentStatus: "PENDING" | "PAID" | "PARTIAL" | "REFUNDED";
  receiptNo: string;
  receiptFileHash: string;
  doctorSignatureHash: string;
  patientConsent: boolean;
  consentDate: string;
}

const DEFAULT_STAFF: StaffMember[] = [
  {
    staffId: "S000",
    role: "OWNER",
    name: "เอกสิทธิ์ ดีจันดา",
    accessLevel: "FULL",
    color: "text-amber-300 bg-amber-500/10 border-amber-500/30",
  },
  {
    staffId: "S001",
    role: "DOCTOR",
    name: "นพ. กิตติศักดิ์ พัฒนเมธา",
    licenseNo: "ว.45892",
    accessLevel: "MEDICAL_RECORDS",
    color: "text-cyan-300 bg-cyan-500/10 border-cyan-500/30",
  },
  {
    staffId: "S002",
    role: "NURSE",
    name: "พว. ศิริพร วงศ์สุวรรณ",
    accessLevel: "MEDICAL_RECORDS_LIMITED",
    color: "text-emerald-300 bg-emerald-500/10 border-emerald-500/30",
  },
  {
    staffId: "S003",
    role: "RECEPTIONIST",
    name: "น.ส. ธนัชชา กิจเจริญ",
    accessLevel: "APPOINTMENT",
    color: "text-purple-300 bg-purple-500/10 border-purple-500/30",
  },
  {
    staffId: "S004",
    role: "CASHIER",
    name: "นาย ปรัชญา สมบูรณ์",
    accessLevel: "BILLING",
    color: "text-rose-300 bg-rose-500/10 border-rose-500/30",
  },
  {
    staffId: "S005",
    role: "PHARMACIST_OR_ASSISTANT",
    name: "ภญ. วรัญญา พิชิตกุล",
    accessLevel: "MEDICATION",
    color: "text-indigo-300 bg-indigo-500/10 border-indigo-500/30",
  },
];

const INITIAL_APPOINTMENTS: Appointment[] = [
  {
    appointmentId: "A0001",
    patientId: "HN-2026-0042",
    patientName: "สมชาย มีสุข",
    patientPhone: "081-234-5678",
    doctorId: "S001",
    appointmentDate: "2026-10-26",
    appointmentTime: "10:30",
    appointmentType: "CONSULTATION",
    reason: "ตรวจสุขภาพประจำปีและติดตามผลอัตราการเต้นของหัวใจ (Cardiac Telemetry Checkup)",
    status: "CONFIRMED",
    createdBy: "S003",
  },
  {
    appointmentId: "A0002",
    patientId: "HN-2026-0089",
    patientName: "พิมพา เจริญกิจ",
    patientPhone: "089-876-5432",
    doctorId: "S001",
    appointmentDate: "2026-10-26",
    appointmentTime: "11:15",
    appointmentType: "FOLLOW_UP",
    reason: "ติดตามผลตรวจคลื่นไฟฟ้าหัวใจ (ECG/HRV follow-up)",
    status: "SCHEDULED",
    createdBy: "S003",
  },
];

const INITIAL_BILLINGS: BillingRecord[] = [
  {
    invoiceNo: "INV0001",
    appointmentId: "A0001",
    invoiceDate: "2026-10-26",
    consultationFee: 800,
    procedureFee: 1200,
    labDiagnosticFee: 1500,
    medicationFee: 950,
    suppliesFee: 250,
    discount: 200,
    vatRate: 0.07,
    insuranceCoverage: 3000,
    paymentMethod: "PROMPTPAY",
    paymentStatus: "PAID",
    receiptNo: "REC-2026-0001",
    receiptFileHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    doctorSignatureHash: "7d9f12fc45b7a82c8abdf8cf26dbcb93163254c98c3fc596bf854fb38d731f86",
    patientConsent: true,
    consentDate: "2026-10-26",
  },
];

interface ClinicManagementViewProps {
  khandhaState?: KhandhaLoopState;
  khandhaTelemetry?: KhandhaTelemetryInput;
  onKhandhaStateChange?: (next: KhandhaLoopState) => void;
  onKhandhaTelemetryChange?: (next: KhandhaTelemetryInput) => void;
}

export const ClinicManagementView: React.FC<ClinicManagementViewProps> = ({
  khandhaState,
  khandhaTelemetry,
  onKhandhaStateChange,
  onKhandhaTelemetryChange,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    | "overview"
    | "appointments"
    | "billing"
    | "verification"
    | "nad_protocol"
    | "trusted_contact"
    | "dual_trust_od"
    | "khandha_loop"
  >("dual_trust_od");

  // Clinic Profile State
  const [clinicProfile] = useState({
    clinicId: "CLK-EKAD-01",
    clinicName: "พีอัญยา คลินิกเวชกรรมและสรีรวิทยา (P Anya Clinical Practice)",
    clinicType: "GENERAL / PHYSIOLOGY / CARDIAC MONITORING",
    licenseNo: "สถานพยาบาลเลขที่ 1020100456",
    address: "เลขที่ 88 อาคารนวัตกรรมสุขภาพ ชั้น 4 กรุงเทพมหานคร",
    phone: "02-123-4567, 081-999-8888",
    openHours: "MON-SAT 09:00 - 18:00 (ปิดวันอาทิตย์)",
  });

  const [staffList] = useState<StaffMember[]>(DEFAULT_STAFF);
  const [appointments, setAppointments] = useState<Appointment[]>(INITIAL_APPOINTMENTS);
  const [billings] = useState<BillingRecord[]>(INITIAL_BILLINGS);
  const [copiedTemplate, setCopiedTemplate] = useState<boolean>(false);

  // Quick Appointment Form state
  const [newPatientName, setNewPatientName] = useState("");
  const [newPatientPhone, setNewPatientPhone] = useState("");
  const [newAppointmentDate, setNewAppointmentDate] = useState("2026-10-27");
  const [newAppointmentTime, setNewAppointmentTime] = useState("14:00");
  const [newAppointmentType, setNewAppointmentType] = useState<Appointment["appointmentType"]>("CONSULTATION");
  const [newReason, setNewReason] = useState("");
  const [isAddingAppointment, setIsAddingAppointment] = useState(false);

  const handleCreateAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPatientName.trim() || !newPatientPhone.trim()) {
      toast.error("กรุณาระบุชื่อผู้ป่วยและเบอร์โทรศัพท์");
      return;
    }

    const nextId = `A000${appointments.length + 1}`;
    const newAppt: Appointment = {
      appointmentId: nextId,
      patientId: `HN-2026-${String(appointments.length + 50).padStart(4, "0")}`,
      patientName: newPatientName,
      patientPhone: newPatientPhone,
      doctorId: "S001",
      appointmentDate: newAppointmentDate,
      appointmentTime: newAppointmentTime,
      appointmentType: newAppointmentType,
      reason: newReason || "General consultation",
      status: "SCHEDULED",
      createdBy: "S003",
    };

    setAppointments((prev) => [newAppt, ...prev]);
    toast.success(`สร้างนัดหมายสำเร็จ: ${nextId} (${newPatientName})`);
    setNewPatientName("");
    setNewPatientPhone("");
    setNewReason("");
    setIsAddingAppointment(false);
  };

  const handleOrderNadTherapy = (protocolType: string, doseDesc: string, cost: number) => {
    const nextId = `A000${appointments.length + 1}`;
    const newAppt: Appointment = {
      appointmentId: nextId,
      patientId: `HN-2026-${String(appointments.length + 50).padStart(4, "0")}`,
      patientName: "ผู้รับบริการโปรโตคอลเสริม NAD+ (Cellular Health)",
      patientPhone: "082-987-6543",
      doctorId: "S001",
      appointmentDate: "2026-10-27",
      appointmentTime: "11:00",
      appointmentType: "PROCEDURE",
      reason: `${protocolType} (${doseDesc}) - พร้อมติดตามคลื่นชีวภาพ Bio-Telemetry`,
      status: "CONFIRMED",
      createdBy: "S001",
    };
    setAppointments((prev) => [newAppt, ...prev]);
    toast.success(`เพิ่มนัดหมายและหัตถการ ${protocolType} สำเร็จ: ${nextId}`);
  };

  const calculateInvoiceTotals = (b: BillingRecord) => {
    const subtotal =
      b.consultationFee +
      b.procedureFee +
      b.labDiagnosticFee +
      b.medicationFee +
      b.suppliesFee;
    const afterDiscount = Math.max(0, subtotal - b.discount);
    const vatAmount = Math.round(afterDiscount * b.vatRate);
    const total = afterDiscount + vatAmount;
    const outOfPocket = Math.max(0, total - b.insuranceCoverage);
    return { subtotal, vatAmount, total, outOfPocket };
  };

  const generateEkadFormattedRecord = () => {
    const currentBilling = billings[0] || INITIAL_BILLINGS[0];
    const { subtotal, vatAmount, total, outOfPocket } = calculateInvoiceTotals(currentBilling);

    return `.ekad:: E-BOX RECORD

OWNER: ${clinicProfile.clinicName} (เอกสิทธิ์ ดีจันดา)
MODULE: IDENTITY / TIMESTAMP / TRACEABILITY / STAFF / APPOINTMENT / BILLING
STORAGE: E-BOX
CONTENT POLICY: CONSENT REQUIRED
PRIVACY: PROTECTED
ACCESS: AUTHORIZED CONTENT ONLY
AUDIT LOG: ENABLED

CORE: IDENTIFY → TRACE → VERIFY → VALIDATE

# ============================================
# 1. CLINIC
# ============================================
CLINIC:
CLINIC_ID: ${clinicProfile.clinicId}
CLINIC_NAME: ${clinicProfile.clinicName}
CLINIC_TYPE: ${clinicProfile.clinicType}
LICENSE_NO: ${clinicProfile.licenseNo}
ADDRESS: ${clinicProfile.address}
PHONE: ${clinicProfile.phone}
OPEN_HOURS: ${clinicProfile.openHours}

# ============================================
# 2. STAFF (เจ้าของ 1 + พนักงาน ${staffList.length - 1})
# ============================================
STAFF:
${staffList
  .map(
    (s) => `- STAFF_ID: ${s.staffId}
  ROLE: ${s.role}
  NAME: ${s.name}${s.licenseNo ? `\n  LICENSE_NO: ${s.licenseNo}` : ""}
  ACCESS_LEVEL: ${s.accessLevel}`
  )
  .join("\n\n")}

# ============================================
# 3. APPOINTMENTS (${appointments.length} active)
# ============================================
${appointments
  .map(
    (a) => `APPOINTMENT:
APPOINTMENT_ID: ${a.appointmentId}
PATIENT_ID: ${a.patientId}
PATIENT_NAME: ${a.patientName}
PATIENT_PHONE: ${a.patientPhone}
DOCTOR_ID: ${a.doctorId}
APPOINTMENT_DATE: ${a.appointmentDate}
APPOINTMENT_TIME: ${a.appointmentTime}
APPOINTMENT_TYPE: ${a.appointmentType}
REASON: ${a.reason}
APPOINTMENT_STATUS: ${a.status}
CREATED_BY: ${a.createdBy}`
  )
  .join("\n\n")}

# ============================================
# 4. BILLING (LATEST RECORD: ${currentBilling.invoiceNo})
# ============================================
BILLING:
INVOICE_NO: ${currentBilling.invoiceNo}
APPOINTMENT_ID: ${currentBilling.appointmentId}
INVOICE_DATE: ${currentBilling.invoiceDate}

ITEMS_THB:
CONSULTATION_FEE: ${currentBilling.consultationFee.toLocaleString()}
PROCEDURE_FEE: ${currentBilling.procedureFee.toLocaleString()}
LAB_AND_DIAGNOSTIC: ${currentBilling.labDiagnosticFee.toLocaleString()}
MEDICATION: ${currentBilling.medicationFee.toLocaleString()}
SUPPLIES: ${currentBilling.suppliesFee.toLocaleString()}

SUBTOTAL_THB: ${subtotal.toLocaleString()}
DISCOUNT_THB: ${currentBilling.discount.toLocaleString()}
VAT_THB: ${vatAmount.toLocaleString()}
TOTAL_THB: ${total.toLocaleString()}
INSURANCE_COVERAGE_THB: ${currentBilling.insuranceCoverage.toLocaleString()}
OUT_OF_POCKET_THB: ${outOfPocket.toLocaleString()}

PAYMENT:
PAYMENT_METHOD: ${currentBilling.paymentMethod}
PAYMENT_STATUS: ${currentBilling.paymentStatus}
RECEIPT_NO: ${currentBilling.receiptNo}
RECEIPT_FILE_HASH: ${currentBilling.receiptFileHash}

# ============================================
# 5. VERIFICATION
# ============================================
VERIFICATION:
VERIFIED_BY: ${currentBilling.appointmentId}
DOCTOR_SIGNATURE_HASH: ${currentBilling.doctorSignatureHash}
PATIENT_CONSENT: ${currentBilling.patientConsent ? "YES" : "NO"}
CONSENT_DATE: ${currentBilling.consentDate}

STATUS: RECORD TEMPLATE DEPLOYMENT: ACTIVE_LOCAL_TEMPLATE
`;
  };

  const handleCopyRecord = () => {
    const text = generateEkadFormattedRecord();
    navigator.clipboard.writeText(text);
    setCopiedTemplate(true);
    toast.success("คัดลอก .ekad E-BOX RECORD เรียบร้อยแล้ว");
    setTimeout(() => setCopiedTemplate(false), 2500);
  };

  const handleExportTextFile = () => {
    const text = generateEkadFormattedRecord();
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ebox_record_${new Date().toISOString().slice(0, 10)}.ekad`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("ส่งออกไฟล์ .ekad เรียบร้อยแล้ว");
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl font-mono text-xs">
      {/* Top Banner */}
      <div className="bg-slate-950 border-b border-slate-800 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/40 rounded-xl text-emerald-400">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-100">
                .ekad :: E-BOX Clinic Practice & Administration System
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                AUDIT LOG: ENABLED
              </span>
            </div>
            <p className="text-slate-400 text-xs mt-0.5">
              Core: IDENTIFY → TRACE → VERIFY → VALIDATE | Protected Health Data & Staff RBAC
            </p>
          </div>
        </div>

        {/* Sub-tab Navigation */}
        <div className="flex flex-wrap bg-slate-900 border border-slate-800 rounded-lg p-1 gap-1 text-xs">
          <button
            onClick={() => setActiveSubTab("overview")}
            className={`px-3 py-1.5 rounded-md font-bold transition flex items-center gap-1.5 ${
              activeSubTab === "overview"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Building2 className="w-3.5 h-3.5" /> คลินิก & บุคลากร (Staff)
          </button>

          <button
            onClick={() => setActiveSubTab("appointments")}
            className={`px-3 py-1.5 rounded-md font-bold transition flex items-center gap-1.5 ${
              activeSubTab === "appointments"
                ? "bg-cyan-600 text-white shadow-md shadow-cyan-600/20"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Calendar className="w-3.5 h-3.5" /> การนัดหมาย ({appointments.length})
          </button>

          <button
            onClick={() => setActiveSubTab("billing")}
            className={`px-3 py-1.5 rounded-md font-bold transition flex items-center gap-1.5 ${
              activeSubTab === "billing"
                ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Receipt className="w-3.5 h-3.5" /> ค่าบริการ & การเงิน (Billing)
          </button>

          <button
            onClick={() => setActiveSubTab("verification")}
            className={`px-3 py-1.5 rounded-md font-bold transition flex items-center gap-1.5 ${
              activeSubTab === "verification"
                ? "bg-purple-600 text-white shadow-md shadow-purple-600/20"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> การยืนยัน & เอกสาร E-BOX
          </button>

          <button
            onClick={() => setActiveSubTab("nad_protocol")}
            className={`px-3 py-1.5 rounded-md font-bold transition flex items-center gap-1.5 ${
              activeSubTab === "nad_protocol"
                ? "bg-rose-600 text-white shadow-md shadow-rose-600/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-rose-400" /> โปรโตคอล NAD+ & สรีรวิทยา
          </button>

          <button
            onClick={() => setActiveSubTab("trusted_contact")}
            className={`px-3 py-1.5 rounded-md font-bold transition flex items-center gap-1.5 ${
              activeSubTab === "trusted_contact"
                ? "bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-amber-300" /> สิทธิ์ของคนที่ไว้ใจ
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab("dual_trust_od")}
            className={`px-3 py-1.5 rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeSubTab === "dual_trust_od"
                ? "bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            }`}
          >
            <FlaskConical
              className={`w-3.5 h-3.5 ${
                activeSubTab === "dual_trust_od" ? "text-slate-950" : "text-cyan-400"
              }`}
            />{" "}
            Optical OD &amp; Dual Trust Lab
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab("khandha_loop")}
            className={`px-3 py-1.5 rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeSubTab === "khandha_loop"
                ? "bg-indigo-500 text-white font-bold shadow-md shadow-indigo-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            }`}
          >
            <Brain
              className={`w-3.5 h-3.5 ${
                activeSubTab === "khandha_loop" ? "text-white" : "text-indigo-400"
              }`}
            />{" "}
            Khandha Lifecycle (5-Stage)
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* SUBTAB 1: Clinic Profile & Staff Directory */}
        {activeSubTab === "overview" && (
          <div className="space-y-6">
            {/* Clinic Info Card */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between border-b border-slate-800/80 pb-3 gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-emerald-400" />
                  <span className="font-bold text-slate-100 text-sm">ข้อมูลสถานพยาบาล (Clinic Information)</span>
                </div>
                <span className="text-[11px] text-slate-400 font-mono">
                  รหัสสถานพยาบาล: <strong className="text-emerald-300">{clinicProfile.clinicId}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px]">ชื่อสถานพยาบาล:</span>
                  <span className="text-slate-200 font-bold">{clinicProfile.clinicName}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">ประเภทสถานพยาบาล:</span>
                  <span className="text-cyan-300">{clinicProfile.clinicType}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">เลขที่ใบอนุญาต:</span>
                  <span className="text-slate-200">{clinicProfile.licenseNo}</span>
                </div>
                <div className="lg:col-span-2">
                  <span className="text-slate-500 block text-[11px]">ที่ตั้งสถานพยาบาล:</span>
                  <span className="text-slate-300">{clinicProfile.address}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">เวลาทำการ & ติดต่อ:</span>
                  <span className="text-amber-300">{clinicProfile.openHours}</span>
                  <span className="block text-slate-400 text-[11px] mt-0.5">{clinicProfile.phone}</span>
                </div>
              </div>
            </div>

            {/* Staff Directory & Role-Based Access Control */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between border-b border-slate-800/80 pb-3 gap-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-cyan-400" />
                  <span className="font-bold text-slate-100 text-sm">
                    บุคลากรและระดับการเข้าถึงข้อมูล (Staff & Role-Based Access Control)
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  โครงสร้าง: เจ้าของ 1 ท่าน + บุคลากรปฏิบัติการ 5 ท่าน
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {staffList.map((staff) => (
                  <div
                    key={staff.staffId}
                    className="p-3.5 bg-slate-900 border border-slate-800 rounded-lg space-y-2 hover:border-slate-700 transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-bold font-mono">{staff.staffId}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${staff.color}`}>
                        {staff.role}
                      </span>
                    </div>
                    <div>
                      <h4 className="text-slate-100 font-bold text-xs">{staff.name}</h4>
                      {staff.licenseNo && (
                        <p className="text-[10px] text-cyan-400 mt-0.5">
                          เลขที่ใบประกอบวิชาชีพ: {staff.licenseNo}
                        </p>
                      )}
                    </div>
                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">Access Level:</span>
                      <span className="text-slate-300 font-semibold">{staff.accessLevel}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 2: Appointments */}
        {activeSubTab === "appointments" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-cyan-400" />
                  ตารางการนัดหมายและการตรวจ (Appointment Schedule)
                </h3>
                <p className="text-slate-400 text-xs mt-0.5">
                  จัดการนัดตรวจ ติดตามอาการ และหัตถการทางการแพทย์
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsAddingAppointment(!isAddingAppointment)}
                className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAddingAppointment ? "ปิดแบบฟอร์ม" : "เพิ่มการนัดหมายใหม่"}</span>
              </button>
            </div>

            {/* New Appointment Form */}
            {isAddingAppointment && (
              <form
                onSubmit={handleCreateAppointment}
                className="bg-slate-950 border border-cyan-500/40 rounded-xl p-4 space-y-3 shadow-xl"
              >
                <div className="font-bold text-cyan-300 text-xs flex items-center gap-1.5 pb-2 border-b border-slate-800">
                  <Calendar className="w-3.5 h-3.5" /> แบบฟอร์มบันทึกนัดหมายผู้ป่วยใหม่
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-slate-400 block mb-1">ชื่อผู้ป่วย *</label>
                    <input
                      type="text"
                      placeholder="เช่น สมชาย มีสุข"
                      value={newPatientName}
                      onChange={(e) => setNewPatientName(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 text-slate-100 rounded p-2 focus:ring-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">เบอร์โทรศัพท์ *</label>
                    <input
                      type="text"
                      placeholder="เช่น 081-234-5678"
                      value={newPatientPhone}
                      onChange={(e) => setNewPatientPhone(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 text-slate-100 rounded p-2 focus:ring-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">วันที่นัดหมาย</label>
                    <input
                      type="date"
                      value={newAppointmentDate}
                      onChange={(e) => setNewAppointmentDate(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 text-slate-100 rounded p-2 focus:ring-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">เวลานัดหมาย</label>
                    <input
                      type="time"
                      value={newAppointmentTime}
                      onChange={(e) => setNewAppointmentTime(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 text-slate-100 rounded p-2 focus:ring-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">ประเภทการนัดหมาย</label>
                    <select
                      value={newAppointmentType}
                      onChange={(e) =>
                        setNewAppointmentType(e.target.value as Appointment["appointmentType"])
                      }
                      className="w-full bg-slate-900 border border-slate-800 text-slate-100 rounded p-2 focus:ring-cyan-500"
                    >
                      <option value="CONSULTATION">CONSULTATION (ตรวจวินิจฉัย)</option>
                      <option value="FOLLOW_UP">FOLLOW_UP (ติดตามผล)</option>
                      <option value="TREATMENT">TREATMENT (การรักษา)</option>
                      <option value="PROCEDURE">PROCEDURE (หัตถการ)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="text-slate-400 block mb-1">อาการ / เหตุผลที่มา</label>
                    <input
                      type="text"
                      placeholder="ระบุอาการสำคัญ เช่น ตรวจคลื่นหัวใจ, ตรวจความดัน"
                      value={newReason}
                      onChange={(e) => setNewReason(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 text-slate-100 rounded p-2 focus:ring-cyan-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddingAppointment(false)}
                    className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded hover:bg-slate-700 transition"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded font-bold shadow transition"
                  >
                    บันทึกนัดหมาย
                  </button>
                </div>
              </form>
            )}

            {/* Appointment List Table */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-900 text-slate-400 text-[11px] uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Appt ID</th>
                    <th className="py-2.5 px-3">ผู้ป่วย (HN / ชื่อ)</th>
                    <th className="py-2.5 px-3">เบอร์ติดต่อ</th>
                    <th className="py-2.5 px-3">วัน-เวลานัด</th>
                    <th className="py-2.5 px-3">ประเภท</th>
                    <th className="py-2.5 px-3">อาการ / เหตุผล</th>
                    <th className="py-2.5 px-3">แพทย์</th>
                    <th className="py-2.5 px-3">สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs">
                  {appointments.map((a) => (
                    <tr key={a.appointmentId} className="hover:bg-slate-900/50 transition">
                      <td className="py-2.5 px-3 font-bold text-cyan-300">{a.appointmentId}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-100">{a.patientName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{a.patientId}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{a.patientPhone}</td>
                      <td className="py-2.5 px-3 text-slate-200">
                        {a.appointmentDate} <span className="text-amber-300">@{a.appointmentTime}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
                          {a.appointmentType}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 max-w-xs truncate">{a.reason}</td>
                      <td className="py-2.5 px-3 text-slate-400 font-mono">{a.doctorId}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            a.status === "CONFIRMED"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUBTAB 3: Billing & Invoicing */}
        {activeSubTab === "billing" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-3 gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-amber-400" />
                  การเงินและใบแจ้งหนี้ (Itemized Billing & Invoicing)
                </h3>
                <p className="text-slate-400 text-xs mt-0.5">
                  คำนวณค่าตรวจ หัตถการ แล็บ เวชภัณฑ์ ประกันสุขภาพ และการชำระเงิน
                </p>
              </div>

              <div className="text-xs font-mono text-slate-400">
                เลขที่ใบแจ้งหนี้: <strong className="text-amber-300">{billings[0].invoiceNo}</strong> (ผูกกับ {billings[0].appointmentId})
              </div>
            </div>

            {/* Invoice Breakdown Cards */}
            {billings.map((b) => {
              const { subtotal, vatAmount, total, outOfPocket } = calculateInvoiceTotals(b);
              return (
                <div key={b.invoiceNo} className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-5 shadow-xl">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                      <span className="text-[11px] text-slate-400 block">ค่าตรวจวินิจฉัย (Consultation)</span>
                      <strong className="text-sm text-slate-200">฿{b.consultationFee.toLocaleString()}</strong>
                    </div>
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                      <span className="text-[11px] text-slate-400 block">ค่าหัตถการ (Procedure)</span>
                      <strong className="text-sm text-slate-200">฿{b.procedureFee.toLocaleString()}</strong>
                    </div>
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                      <span className="text-[11px] text-slate-400 block">แล็บ / ตรวจพิเศษ (Lab/Diag)</span>
                      <strong className="text-sm text-slate-200">฿{b.labDiagnosticFee.toLocaleString()}</strong>
                    </div>
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                      <span className="text-[11px] text-slate-400 block">ค่ายา (Medication)</span>
                      <strong className="text-sm text-slate-200">฿{b.medicationFee.toLocaleString()}</strong>
                    </div>
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                      <span className="text-[11px] text-slate-400 block">เวชภัณฑ์ (Supplies)</span>
                      <strong className="text-sm text-slate-200">฿{b.suppliesFee.toLocaleString()}</strong>
                    </div>
                    <div className="p-3 bg-slate-900 border border-amber-500/40 rounded-lg">
                      <span className="text-[11px] text-amber-300 block font-bold">รวมทั้งสิ้น (Net Total)</span>
                      <strong className="text-base text-amber-300 font-extrabold">฿{total.toLocaleString()}</strong>
                    </div>
                  </div>

                  {/* Summary & Payment details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-800/80">
                    <div className="bg-slate-900 p-3.5 rounded-lg border border-slate-800 space-y-2">
                      <h4 className="font-bold text-slate-200 text-xs flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5 text-emerald-400" /> สรุปยอดค่าบริการ (Financial Summary)
                      </h4>
                      <div className="space-y-1 text-slate-300 text-xs">
                        <div className="flex justify-between">
                          <span>ยอดรวมรายการ (Subtotal):</span>
                          <span>฿{subtotal.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-rose-300">
                          <span>ส่วนลด (Discount):</span>
                          <span>-฿{b.discount.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>ภาษีมูลค่าเพิ่ม (VAT 7%):</span>
                          <span>+฿{vatAmount.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-cyan-300 pt-1 border-t border-slate-800">
                          <span>ความคุ้มครองประกันสุขภาพ:</span>
                          <span>฿{b.insuranceCoverage.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-base font-bold text-emerald-300 pt-1 border-t border-slate-800">
                          <span>ยอดที่ผู้ป่วยชำระเอง (Out of Pocket):</span>
                          <span>฿{outOfPocket.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-900 p-3.5 rounded-lg border border-slate-800 space-y-2">
                      <h4 className="font-bold text-slate-200 text-xs flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-cyan-400" /> ข้อมูลการชำระเงินและหลักฐาน (Payment & Receipt Hash)
                      </h4>
                      <div className="space-y-1.5 text-slate-300 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-400">วิธีชำระเงิน:</span>
                          <span className="font-bold text-cyan-300">{b.paymentMethod}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">สถานะการชำระเงิน:</span>
                          <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                            {b.paymentStatus}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">เลขที่ใบเสร็จ:</span>
                          <span className="font-mono text-slate-200">{b.receiptNo}</span>
                        </div>
                        <div className="pt-1 border-t border-slate-800">
                          <span className="text-slate-500 text-[10px] block">SHA-256 Receipt Integrity Hash:</span>
                          <span className="font-mono text-[10px] text-amber-300 break-all">{b.receiptFileHash}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* SUBTAB 4: Verification, Patient Consent & Export */}
        {activeSubTab === "verification" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-3 gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-purple-400" />
                  การยืนยันทางคลินิกและความยินยอมผู้ป่วย (Clinical Verification & Consent)
                </h3>
                <p className="text-slate-400 text-xs mt-0.5">
                  เก็บบันทึกความยินยอมผู้ป่วย (Patient Consent) และลายมือชื่ออิเล็กทรอนิกส์ของแพทย์
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyRecord}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded-lg transition flex items-center gap-1.5 font-bold cursor-pointer"
                >
                  {copiedTemplate ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedTemplate ? "คัดลอกแล้ว" : "คัดลอก .ekad Template"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportTextFile}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition flex items-center gap-1.5 font-bold cursor-pointer shadow-md shadow-purple-600/20"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ส่งออกไฟล์ .ekad</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                <h4 className="font-bold text-slate-200 text-xs flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-400" /> สถานะความยินยอมของผู้ป่วย (Patient Consent Status)
                </h4>
                <div className="p-3 bg-emerald-950/20 border border-emerald-500/30 rounded-lg space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-300 text-xs">ความยินยอมเข้ารับการตรวจและเปิดเผยข้อมูล:</span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40">
                      CONSENT: YES
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    บันทึกเมื่อ: <strong className="text-slate-200">{billings[0].consentDate}</strong>
                  </div>
                </div>
              </div>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                <h4 className="font-bold text-slate-200 text-xs flex items-center gap-1.5">
                  <Stethoscope className="w-4 h-4 text-cyan-400" /> ลายมือชื่อแพทย์ผู้ตรวจ (Doctor Digital Signature)
                </h4>
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                  <div className="text-slate-300 text-xs">
                    แพทย์ผู้ตรวจ: <strong className="text-cyan-300">นพ. กิตติศักดิ์ พัฒนเมธา (ว.45892)</strong>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Digital Signature SHA-256 Digest:
                  </div>
                  <div className="font-mono text-[10px] text-amber-300 break-all">
                    {billings[0].doctorSignatureHash}
                  </div>
                </div>
              </div>
            </div>

            {/* Generated .ekad E-Box Record Preview */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-bold flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-amber-400" /> ตัวอย่างระเบียนที่สร้างขึ้น (.ekad E-Box Record Format)
                </span>
                <span className="text-slate-500 text-[11px]">รูปแบบข้อความโครงสร้างแบบขยายต่อได้ (Append-Only Text Block)</span>
              </div>

              <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-emerald-300 font-mono text-xs overflow-x-auto max-h-80 overflow-y-auto leading-relaxed shadow-inner">
                {generateEkadFormattedRecord()}
              </pre>
            </div>
          </div>
        )}

        {/* SUBTAB 5: NAD+ & Cellular Bioenergetics Protocols */}
        {activeSubTab === "nad_protocol" && (
          <div className="space-y-6">
            {/* Cellular Bioenergetics Overview Header */}
            <div className="bg-gradient-to-r from-rose-950/40 via-purple-950/40 to-slate-900 border border-rose-500/30 rounded-2xl p-6">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                      CELLULAR COENZYME & LONGEVITY METABOLISM
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/40 font-mono">
                      MW: 663.43 g/mol
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-rose-400" />
                    โปรโตคอล NAD+ (Nicotinamide Adenine Dinucleotide) & สรีรวิทยาคลินิก
                  </h3>
                  <p className="text-slate-300 text-xs max-w-3xl leading-relaxed">
                    NAD+ เป็นโคเอนไซม์สำคัญสูงสุดในไมโทคอนเดรียสำหรับการสร้างพลังงาน ATP (Cellular Respiration ผ่าน Complex I),
                    การทำงานของเอนไซม์ชะลอวัย <strong>Sirtuins (SIRT1-7)</strong> และการซ่อมแซมรหัสพันธุกรรมดีเอ็นเอผ่าน <strong>PARP-1</strong>
                    ระดับ NAD+ ในเนื้อเยื่อจะลดลงตามอายุขัย (ลดลง 50% เมื่ออายุประมาณ 40-50 ปี)
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                  <button
                    onClick={() => handleOrderNadTherapy("IV NAD+ Cellular Restoration", "500mg in 500mL NSS / 3 hrs", 9500)}
                    className="px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-rose-600/30 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> สั่งหัตถการ IV NAD+ (500mg)
                  </button>
                  <button
                    onClick={() => handleOrderNadTherapy("Oral NMN Supplementation", "500mg Daily Morning Dose", 3200)}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> สั่งจ่าย NMN Capsule
                  </button>
                </div>
              </div>
            </div>

            {/* Inhalation Warning Callout */}
            <div className="p-4 bg-red-950/60 border border-red-500/70 rounded-xl flex items-start gap-3 shadow-lg shadow-red-950/40">
              <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5 animate-pulse" />
              <div className="text-xs space-y-1">
                <div className="font-bold text-red-200 flex items-center gap-2">
                  <span>ข้อเตือนความปลอดภัยทางคลินิก: ไม่แนะนำการสูดดม (Inhalation / Nebulization) NAD+ โดยเด็ดขาด</span>
                </div>
                <p className="text-red-300/90 leading-relaxed text-[11px]">
                  โมเลกุลของ NAD+ มีน้ำหนักโมเลกุลสูงถึง <strong>663.43 g/mol</strong> และมีขั้วสูง (Highly Polar Di-nucleotide)
                  เยื่อบุถุงลมปอดไม่ได้ถูกออกแบบมาให้ดูดซึมสารประกอบนิวคลีโอไทด์ขนาดใหญ่เช่นนี้ การทำละอองฝอย (Aerosolization) เสี่ยงทำให้สารลดแรงตึงผิวในปอด (Pulmonary Surfactant)
                  เสียสมดุล เกิดการระคายเคืองทางเดินหายใจ หลอดลมหดเกร็งเฉียบพลัน (Bronchospasm) และยังไม่มีการศึกษาด้านความปลอดภัยทางเภสัชจลนศาสตร์ในมนุษย์รองรับ
                </p>
              </div>
            </div>

            {/* Biochemical Pathways Matrix */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-100 text-sm flex items-center gap-2">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  1. เส้นทางการสังเคราะห์ทางชีวเคมี (Biochemical Synthesis Pathways: B3 → NAD+)
                </h4>
                <span className="text-[11px] text-slate-500 font-mono">Cellular Enzymatic Kinetics</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-950 rounded-xl border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300 text-xs">Salvage Pathway</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-cyan-500/20 text-cyan-300 font-mono">
                      NAM / NMN
                    </span>
                  </div>
                  <div className="text-slate-300 font-mono text-[11px] bg-slate-900 p-2.5 rounded border border-slate-800">
                    NAM → (NAMPT) → NMN → (NMNAT) → NAD+
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    เป็นเส้นทางหลักที่ร่างกายใช้สร้าง NAD+ หมุนเวียนถึง 80-90% โดยมีเอนไซม์ <strong>NAMPT</strong> เป็น Rate-Limiting Step
                    การให้ <strong>NMN</strong> สามารถข้ามจุดคอดขวดนี้ได้ทันที
                  </p>
                </div>

                <div className="p-4 bg-slate-950 rounded-xl border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-purple-300 text-xs">Preiss-Handler Pathway</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-500/20 text-purple-300 font-mono">
                      Niacin (NA)
                    </span>
                  </div>
                  <div className="text-slate-300 font-mono text-[11px] bg-slate-900 p-2.5 rounded border border-slate-800">
                    NA → (NAPRT) → NaMN → NaAD → NAD+
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    เส้นทางการสังเคราะห์จาก <strong>Nicotinic Acid (Niacin)</strong> ผ่านเอนไซม์ NAPRT เป็นทางเลือกดั้งเดิมราคาประหยัด
                    แต่มักทำให้เกิดอาการหน้าแดงร้อนวูบวาบ (Flushing) จากการกระตุ้นตัวรับ GPR109A
                  </p>
                </div>

                <div className="p-4 bg-slate-950 rounded-xl border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-300 text-xs">NRK Kinase Pathway</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 font-mono">
                      NR (Nicotinamide Riboside)
                    </span>
                  </div>
                  <div className="text-slate-300 font-mono text-[11px] bg-slate-900 p-2.5 rounded border border-slate-800">
                    NR → (NRK1/2) → NMN → (NMNAT) → NAD+
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    <strong>NR</strong> เข้าสู่เซลล์ผ่านตัวขนส่งนิวคลีโอไซด์ แล้วถูกฟอสโฟรีเลชันด้วยเอนไซม์ <strong>NRK1/2</strong> กลายเป็น NMN
                    ก่อนเปลี่ยนเป็น NAD+ ในไมโทคอนเดรียและไซโตพลาสซึม
                  </p>
                </div>
              </div>
            </div>

            {/* Dosage Matrix & Clinical Form Comparisons */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-100 text-sm flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-amber-400" />
                  2. ขนาดรับประทานและข้อบ่งใช้ทางคลินิก (Clinical Dosages & Protocols)
                </h4>
                <span className="text-[11px] text-slate-500">อ้างอิงงานวิจัย RCT ในมนุษย์</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* NMN */}
                <div className="p-4 bg-slate-950 rounded-xl border border-cyan-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300 text-sm">Oral NMN</span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-500/20 text-cyan-300 font-bold">
                      ยอดนิยมสูง
                    </span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="text-slate-400">ขนาดมาตรฐาน:</div>
                    <div className="text-white font-bold font-mono text-base">250 - 500 mg/วัน</div>
                    <div className="text-slate-500 text-[11px]">(งานวิจัยใช้ได้ถึง 900 - 1,000 mg/วัน)</div>
                  </div>
                  <div className="text-[11px] text-slate-300 leading-relaxed space-y-1 pt-2 border-t border-slate-800">
                    <div>• <strong>วิธีใช้:</strong> รับประทานตอนเช้าก่อนอาหาร หรืออมใต้ลิ้น (Sublingual)</div>
                    <div>• <strong>จุดเด่น:</strong> เปลี่ยนเป็น NAD+ รวดเร็ว ช่วยฟื้นฟูความไวอินซูลินและพละกำลัง</div>
                    <div>• <strong>รูปแบบ:</strong> แคปซูล Liposomal หรือผงบริสุทธิ์</div>
                  </div>
                </div>

                {/* NR */}
                <div className="p-4 bg-slate-950 rounded-xl border border-emerald-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-300 text-sm">Oral NR</span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 font-bold">
                      หลักฐานวิจัยแน่น
                    </span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="text-slate-400">ขนาดมาตรฐาน:</div>
                    <div className="text-white font-bold font-mono text-base">300 - 600 mg/วัน</div>
                    <div className="text-slate-500 text-[11px]">(แบ่งทาน 300 mg เช้า-เที่ยง)</div>
                  </div>
                  <div className="text-[11px] text-slate-300 leading-relaxed space-y-1 pt-2 border-t border-slate-800">
                    <div>• <strong>วิธีใช้:</strong> พร้อมอาหารมื้อเช้า เพื่อการดูดซึมที่คงที่</div>
                    <div>• <strong>จุดเด่น:</strong> มีการจดสิทธิบัตร Niagen® ศึกษาความปลอดภัยในมนุษย์ระยะยาว</div>
                    <div>• <strong>ข้อพิจารณา:</strong> ส่วนใหญ่ถูกเมแทบอลิซึมผ่านตับเป็น NAM บางส่วน</div>
                  </div>
                </div>

                {/* Niacinamide */}
                <div className="p-4 bg-slate-950 rounded-xl border border-amber-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-300 text-sm">Niacinamide (NAM)</span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 font-bold">
                      ประหยัดงบ
                    </span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="text-slate-400">ขนาดมาตรฐาน:</div>
                    <div className="text-white font-bold font-mono text-base">100 - 500 mg/วัน</div>
                    <div className="text-red-400 text-[11px] font-bold">ไม่ควรเกิน 1,000 mg/วัน</div>
                  </div>
                  <div className="text-[11px] text-slate-300 leading-relaxed space-y-1 pt-2 border-t border-slate-800">
                    <div>• <strong>วิธีใช้:</strong> ทานพร้อมมื้ออาหารทั่วไป</div>
                    <div>• <strong>คำเตือน:</strong> หากทานโดสสูง (&gt;1,000 mg) จะเกิด Feedback Inhibition ไปยับยั้ง SIRT1 และ PARP-1</div>
                    <div>• <strong>ข้อดี:</strong> ไม่มีอาการหน้าแดง (No-Flush) ราคาเข้าถึงง่าย</div>
                  </div>
                </div>

                {/* IV NAD+ */}
                <div className="p-4 bg-slate-950 rounded-xl border border-rose-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-rose-300 text-sm">IV NAD+ Infusion</span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-rose-500/20 text-rose-300 font-bold">
                      หัตถการแพทย์
                    </span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="text-slate-400">ขนาดทางคลินิก:</div>
                    <div className="text-white font-bold font-mono text-base">250 - 500 mg / ครั้ง</div>
                    <div className="text-rose-400 text-[11px] font-mono">หยดช้า 2 - 4 ชั่วโมง</div>
                  </div>
                  <div className="text-[11px] text-slate-300 leading-relaxed space-y-1 pt-2 border-t border-slate-800">
                    <div>• <strong>วิธีใช้:</strong> ละลายใน 0.9% NSS 500 mL ควบคุมอัตราหยดอย่างเคร่งครัด</div>
                    <div>• <strong>จุดเด่น:</strong> เข้าสู่กระแสเลือด 100% ไม่ผ่าน First-pass metabolism ในตับ</div>
                    <div>• <strong>การเฝ้าระวัง:</strong> ต้องเฝ้าระวังอัตราชีพจรและอาการแน่นหน้าอก</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Quality Standards & Brand Verification Guide */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                <h4 className="font-bold text-slate-100 text-sm flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  3. เกณฑ์การเลือกซื้อแบรนด์ NMN / NR ที่ได้มาตรฐาน
                </h4>
                <div className="space-y-3 text-xs text-slate-300">
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1">
                    <strong className="text-emerald-300 font-bold">1. ใบรายงานผลตรวจแล็บอิสระ (Third-Party CoA / HPLC Tested)</strong>
                    <p className="text-slate-400 text-[11px]">
                      ต้องแสดงระดับความบริสุทธิ์ $\ge$98-99% ด้วยวิธี HPLC และต้องระบุชัดเจนว่าเป็น <strong>$\beta$-NMN (Beta-isomer)</strong>
                      เนื่องจาก $\alpha$-NMN เป็นไอโซเมอร์ที่ไม่มีฤทธิ์ทางชีวภาพ
                    </p>
                  </div>

                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1">
                    <strong className="text-cyan-300 font-bold">2. ตรวจสารปนเปื้อนและโลหะหนัก (Heavy Metals & Microbiological Screen)</strong>
                    <p className="text-slate-400 text-[11px]">
                      ต้องผ่านเกณฑ์ USP หรือ NSF ปราศจากสารตะกั่ว (Lead), สารหนู (Arsenic), แคดเมียม (Cadmium) และปรอท (Mercury)
                    </p>
                  </div>

                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1">
                    <strong className="text-purple-300 font-bold">3. วัตถุดิบมีสิทธิบัตรมาตรฐานสากล (Patented Ingredients)</strong>
                    <p className="text-slate-400 text-[11px]">
                      เช่น <strong>Niagen®</strong> (สิทธิบัตร NR โดย ChromaDex), <strong>Uthever®</strong> (วัตถุดิบ NMN ที่มีการทดลองทางคลินิก),
                      หรือแบรนด์เกรดการแพทย์ เช่น Thorne, Life Extension, Renue By Science
                    </p>
                  </div>
                </div>
              </div>

              {/* IV Protocol & Telemetry Monitoring */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                <h4 className="font-bold text-slate-100 text-sm flex items-center gap-2">
                  <HeartPulse className="w-4 h-4 text-rose-400" />
                  4. กลไกผลข้างเคียงและการติดตามคลื่นหัวใจขณะให้ IV NAD+
                </h4>
                <div className="space-y-3 text-xs text-slate-300">
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1">
                    <strong className="text-rose-300 font-bold">ทำไมการหยด IV NAD+ เร็วเกินไปจึงทำให้แน่นหน้าอก?</strong>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      เมื่อ NAD+ ไหลเข้ากระแสเลือดอย่างรวดเร็ว ส่วนหนึ่งจะถูกเอนไซม์ภายนอกเซลล์ (CD73/CD38) ย่อยสลายเป็น Adenosine
                      ซึ่งออกฤทธิ์กระตุ้นตัวรับ <strong>A1 / A2A Adenosine Receptors</strong> ทำให้กล้ามเนื้อเรียบในทางเดินอาหารบีบเกร็ง ปวดเกร็งท้อง
                      หลอดเลือดส่วนปลายขยายตัว และรู้สึกแน่นหนักในทรวงอก (Chest Tightness / Globus Sensation)
                    </p>
                  </div>

                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1">
                    <strong className="text-amber-300 font-bold">การปรับอัตราการหยด (Rate Titration Protocol)</strong>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      เริ่มต้นที่ 20-30 หยด/นาที สังเกตอาการ 15 นาทีแรก หากมีอาการมึน แน่นอก ให้ชะลออัตราหยดลงทันที
                      พร้อมมอนิเตอร์อัตราการเต้นหัวใจผ่านเซนเซอร์ Bio-Telemetry (เชื่อมโยงกับระบบตัวกรอง Sage-Husa Filter เพื่อแยกแยะภาวะ Tachycardia)
                    </p>
                  </div>

                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1">
                    <strong className="text-slate-200 font-bold">ข้อห้ามใช้ทางคลินิก (Contraindications)</strong>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      ผู้ป่วยที่มีเนื้องอกหรือมะเร็งที่กำลังลุกลาม (Active Malignancy) ควรปรึกษาแพทย์อย่างใกล้ชิด เนื่องจากเซลล์มะเร็งอาจใช้ NAD+ ในการแบ่งตัว,
                      หญิงตั้งครรภ์/ให้นมบุตร และผู้มีภาวะไตหรือตับวายรุนแรง
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 6: Trusted Contact Permissions (ASCII UI Implementation) */}
        {activeSubTab === "trusted_contact" && (
          <div className="space-y-6">
            <TrustedContactPermissions />
          </div>
        )}

        {/* SUBTAB 7: Optical OD & Dual Trust Audit Lab */}
        {activeSubTab === "dual_trust_od" && (
          <div className="space-y-6">
            <DualTrustOpticalLab />
          </div>
        )}

        {/* SUBTAB 8: 5-Stage Khandha Lifecycle Monitor */}
        {activeSubTab === "khandha_loop" && (
          <div className="space-y-6">
            <KhandhaLoopMonitor
              state={khandhaState}
              telemetry={khandhaTelemetry}
              onStateChange={onKhandhaStateChange}
              onTelemetryChange={onKhandhaTelemetryChange}
            />
          </div>
        )}
      </div>
    </div>
  );
};
