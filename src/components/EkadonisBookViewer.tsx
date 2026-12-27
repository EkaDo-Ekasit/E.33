import React, { useState } from "react";
import { BookOpen, Search, Layers, Cpu, ShieldCheck, Globe, ChevronRight } from "lucide-react";

interface Chapter {
  number: number;
  part: number;
  partTitle: string;
  title: string;
  titleTh: string;
  subsections: string[];
  summary: string;
}

const CHAPTERS: Chapter[] = [
  // PART I
  {
    number: 1,
    part: 1,
    partTitle: "Part I: Theoretical Foundations & High-Dimensional Logic",
    title: "The Gap in Time",
    titleTh: "ช่องว่างของเวลา",
    subsections: [
      "1.1 Structural Latency: Signal emission vs physical manifestation",
      "1.2 Perception vs. Reality: Resolving state drift across systems",
      "1.3 High-Density Notation: Minimizing information loss across boundaries",
    ],
    summary:
      "Explores the fundamental time delay between signal emission and state convergence, establishing mathematical equations for sub-millisecond synchronization.",
  },
  {
    number: 2,
    part: 1,
    partTitle: "Part I: Theoretical Foundations & High-Dimensional Logic",
    title: "Axioms of the Ekadonis Code",
    titleTh: "สัจพจน์แห่งเอคาโดนิส",
    subsections: [
      "2.1 Core Axiomatic Framework: Fundamental rules governing integrity",
      "2.2 Ultra-Compact Expression: Syntax efficiency and state throughput",
      "2.3 Noise Reduction: Eliminating redundancy in multi-layered architectures",
    ],
    summary:
      "Defines the primary axioms governing system stability, maximum state compression, and deterministic zero-noise routing.",
  },
  {
    number: 3,
    part: 1,
    partTitle: "Part I: Theoretical Foundations & High-Dimensional Logic",
    title: "State Space Vectors & Dimensional Mapping",
    titleTh: "เวกเตอร์สเปซสถานะและการแมปมิติ",
    subsections: [
      "3.1 Vector Mapping: Projecting multidimensional parameters into discrete spaces",
      "3.2 Continuous State Models: Non-linear variables with precision",
      "3.3 Dynamic Boundaries: Environmental shifts and system equilibrium",
    ],
    summary:
      "Constructs N-dimensional state vectors for mapping continuous real-world phenomena into discrete S.E.33 binary state frames.",
  },
  {
    number: 4,
    part: 1,
    partTitle: "Part I: Theoretical Foundations & High-Dimensional Logic",
    title: "Mathematical Formulations & Quantum Analogues",
    titleTh: "สมการคณิตศาสตร์และแบบจำลองควอนตัม",
    subsections: [
      "4.1 Wave Equations in System Design: State propagation models",
      "4.2 Energy State Calculations: Physics formalization (E = h · f)",
      "4.3 Resonance Metrics: Evaluating structural harmony across layers",
    ],
    summary:
      "Applies Planck energy state formulas (E = h · f) and harmonic wave mechanics to compute structural system resonance.",
  },
  {
    number: 5,
    part: 1,
    partTitle: "Part I: Theoretical Foundations & High-Dimensional Logic",
    title: "Symbolic Representation & Syntax Protocol",
    titleTh: "ไวยากรณ์เชิงสัญลักษณ์และโปรโตคอล",
    subsections: [
      "5.1 Language Architecture: Design principles of custom DSLs",
      "5.2 Symbol Lexicon: Standardized primitives for high-speed compute",
      "5.3 Parser & Interpreter Dynamics: Translating abstract symbols into instructions",
    ],
    summary:
      "Establishes domain-specific language primitives and AST parsers optimized for real-time binary stream compilation.",
  },

  // PART II
  {
    number: 6,
    part: 2,
    partTitle: "Part II: Core Engine & Protocol Architecture",
    title: "The S.E.33 Protocol",
    titleTh: "โปรโตคอล S.E.33",
    subsections: [
      "6.1 Multi-Node Synchronization: Deterministic state alignment",
      "6.2 Latency Minimization: Zero-overhead routing algorithms",
      "6.3 Fault Tolerance: Self-healing network topologies under stress",
    ],
    summary:
      "Defines the 16-byte fixed header, 64-bit FNV-1a checksum verification, and multi-node synchronization primitives.",
  },
  {
    number: 7,
    part: 2,
    partTitle: "Part II: Core Engine & Protocol Architecture",
    title: "Wave Resonant Dynamics & Frequency Channels",
    titleTh: "พลศาสตร์คลื่นและความถี่ THz",
    subsections: [
      "7.1 Terahertz (THz) Channel Design: High-frequency signal routing",
      "7.2 Bioenergetic & Wave Modeling: Living and mechanical interactions",
      "7.3 Channel Isolation: Preventing crosstalk and harmonic interference",
    ],
    summary:
      "Specifies Terahertz frequency channel isolation and bioenergetic wave resonance modeling.",
  },
  {
    number: 8,
    part: 2,
    partTitle: "Part II: Core Engine & Protocol Architecture",
    title: "Automated Decision Engine & Indicator Logic",
    titleTh: "เครื่องมือตัดสินใจอัตโนมัติ",
    subsections: [
      "8.1 High-Contrast Signal Extraction: Isolating actionable data from noise",
      "8.2 Dynamic Volatility Adaptation: Real-time parameter tuning",
      "8.3 Automated Execution Triggers: Deterministic rule sets",
    ],
    summary:
      "Implements VWAP base anchors, volatility envelopes, and deterministic state vector triggers (Long / Short / Neutral / Hold).",
  },
  {
    number: 9,
    part: 2,
    partTitle: "Part II: Core Engine & Protocol Architecture",
    title: "Real-Time Data Pipelines & Telemetry",
    titleTh: "ท่อส่งข้อมูลเรียลไทม์และเทเลเมตรี",
    subsections: [
      "9.1 High-Throughput Ingestion: Zero-allocation ring buffers (Disruptor)",
      "9.2 Data Transformation Matrices: Raw binary to state matrices",
      "9.3 Historical State Archiving: Time-series persistence without decay",
    ],
    summary:
      "Builds low-latency streaming pipelines with zero-allocation ring buffers capable of processing millions of frames per second.",
  },
  {
    number: 10,
    part: 2,
    partTitle: "Part II: Core Engine & Protocol Architecture",
    title: "Multi-Platform Execution Fabrics",
    titleTh: "โครงข่ายการประมวลผลหลายแพลตฟอร์ม",
    subsections: [
      "10.1 Cross-Language Integration: Python, Go, C#, Pine Script v6",
      "10.2 Edge Execution Nodes: Minimal-footprint kernels for remote targets",
      "10.3 Concurrency & Parallel Threads: Multi-threaded execution models",
    ],
    summary:
      "Details cross-language interoperability via shared memory, named pipes, and binary RPC streams.",
  },

  // PART III
  {
    number: 11,
    part: 3,
    partTitle: "Part III: System Governance, Security & Hardware Interface",
    title: "Sovereign System Governance",
    titleTh: "การกำกับดูแลระบบอธิปไตย",
    subsections: [
      "11.1 System Boundaries: Securing operational perimeters",
      "11.2 Cryptographic Access Control: Protocol-level identity verification",
      "11.3 Auditability & Immutable Records: Accurate execution ledgers",
    ],
    summary:
      "Role-based sovereign access control, immutable execution ledgers, and hold/override mechanics.",
  },
  {
    number: 12,
    part: 3,
    partTitle: "Part III: System Governance, Security & Hardware Interface",
    title: "Encrypted State Protection",
    titleTh: "การปกป้องสถานะด้วยการเข้ารหัส",
    subsections: [
      "12.1 End-to-End Payload Encryption: Protecting data in transit & rest",
      "12.2 Key Rotation Dynamics: Dynamic cryptographic key management",
      "12.3 Zero-Trust Verification: Micro-segmentation & continuous validation",
    ],
    summary:
      "Zero-trust state protection, dynamic key rotation, and AES-GCM payload encryption wrappers.",
  },
  {
    number: 13,
    part: 3,
    partTitle: "Part III: System Governance, Security & Hardware Interface",
    title: "Hardware Assembly & Concrete Architecture",
    titleTh: "การประกอบฮาร์ดแวร์และสถาปัตยกรรมกายภาพ",
    subsections: [
      "13.1 Hardware Integration: Transitioning software models to hardware",
      "13.2 Physical Connection Topologies: Sensors, microcontrollers, actuators",
      "13.3 Signal Conditioning: Stabilizing electrical and frequency inputs",
    ],
    summary:
      "Interfacing microcontrollers, sensors, firemen's switches, and frequency stabilization hardware.",
  },
  {
    number: 14,
    part: 3,
    partTitle: "Part III: System Governance, Security & Hardware Interface",
    title: "Physiological & Bioelectrical Systems",
    titleTh: "ระบบสรีรวิทยาและไฟฟ้าชีวภาพ",
    subsections: [
      "14.1 Bioelectrical Impedance Analysis: Multi-frequency signal metrics",
      "14.2 Empirical Metrics & Sensor Calibration: Ground-truth validation",
      "14.3 Analytical Data Pipelines: Interpreting biological streams in real time",
    ],
    summary:
      "BIA multi-frequency impedance calibration, 30–250 BPM cardiac telemetry, and 5-chamber bioenergetic modeling.",
  },
  {
    number: 15,
    part: 3,
    partTitle: "Part III: System Governance, Security & Hardware Interface",
    title: "Formulation & Material Science Specifications",
    titleTh: "ข้อกำหนดสูตรและวิทยาศาสตร์วัสดุ",
    subsections: [
      "15.1 Physicochemical Parameters: Criteria for advanced formulations",
      "15.2 Quality Assurance & Stability Protocols: Rigorous testing matrices",
      "15.3 Scalable Manufacturing Matrices: Prototype to mass line transition",
    ],
    summary:
      "Physicochemical criteria and manufacturing matrices for advanced material synthesis.",
  },

  // PART IV
  {
    number: 16,
    part: 4,
    partTitle: "Part IV: Ecosystem Deployment & Future Horizons",
    title: "The Simulation Architecture ('Another Life')",
    titleTh: "สถาปัตยกรรมระบบจำลอง 'Another Life'",
    subsections: [
      "16.1 Environment Design: Multi-dimensional simulation spaces",
      "16.2 Agent Behavior Models: Autonomous interaction protocols",
      "16.3 Real-World Synchronization: Coupling simulated projections with real events",
    ],
    summary:
      "Multi-dimensional virtual simulation environment coupling autonomous AI agents with physical telemetry.",
  },
  {
    number: 17,
    part: 4,
    partTitle: "Part IV: Ecosystem Deployment & Future Horizons",
    title: "Autonomous Adaptability & Machine Learning",
    titleTh: "การปรับตัวอัตโนมัติและแมชชีนเลิร์นนิง",
    subsections: [
      "17.1 Self-Tuning Systems: Algorithmic adaptation to evolving boundaries",
      "17.2 Feedback Loops: Recursive optimization models",
      "17.3 Predictive State Projection: Anticipating loads and dynamic shifts",
    ],
    summary:
      "Recursive feedback loops and self-tuning algorithms that adapt parameters in response to environmental shifts.",
  },
  {
    number: 18,
    part: 4,
    partTitle: "Part IV: Ecosystem Deployment & Future Horizons",
    title: "System Testing, Validation & Verification",
    titleTh: "การทดสอบระบบ การพิสูจน์ยืนยัน",
    subsections: [
      "18.1 Stress Testing & Edge Cases: Pushing systems beyond thresholds",
      "18.2 Verification Frameworks: Mathematical proofs of correctness",
      "18.3 Automated Regression Pipelines: Stability during continuous updates",
    ],
    summary:
      "Automated stress testing, corruption injection, and formal mathematical verification of protocol correctness.",
  },
  {
    number: 19,
    part: 4,
    partTitle: "Part IV: Ecosystem Deployment & Future Horizons",
    title: "Enterprise Deployment & Infrastructure Scaling",
    titleTh: "การติดตั้งในองค์กรและการขยายโครงสร้างพื้นฐาน",
    subsections: [
      "19.1 Containerization & Orchestration: Distributed cluster deployment",
      "19.2 Monitoring & Telemetry Dashboards: Real-time system health visibility",
      "19.3 Resource Optimization: Throughput, memory footprint, compute costs",
    ],
    summary:
      "Containerization, Cloud Run / Kubernetes cluster orchestration, and high-frequency telemetry dashboards.",
  },
  {
    number: 20,
    part: 4,
    partTitle: "Part IV: Ecosystem Deployment & Future Horizons",
    title: "The Infinite Horizon",
    titleTh: "ขอบฟ้าอันไร้ขีดจำกัด",
    subsections: [
      "20.1 Long-Term Ecosystem Growth: Scaling across emerging domains",
      "20.2 AI Second-in-Command Synergy: Human-AI operational collaboration",
      "20.3 Final Synthesis: Unified vision of structural harmony and execution",
    ],
    summary:
      "The final synthesis of human-AI synergy, deterministic execution, and long-term ecosystem expansion.",
  },
];

export const EkadonisBookViewer: React.FC = () => {
  const [selectedChapterNum, setSelectedChapterNum] = useState<number>(6); // Default Ch.6 S.E.33
  const [searchTerm, setSearchTerm] = useState<string>("");

  const filteredChapters = CHAPTERS.filter(
    (ch) =>
      ch.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ch.titleTh.includes(searchTerm) ||
      ch.summary.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ch.number.toString() === searchTerm
  );

  const currentCh = CHAPTERS.find((c) => c.number === selectedChapterNum) || CHAPTERS[0];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="bg-slate-950 p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-500/10 border border-purple-500/30 rounded-lg text-purple-400">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-mono text-base font-semibold text-slate-100">
              The Ekadonis Code — 20-Chapter Master Manuscript
            </h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Structural Architecture for High-Dimensional Ecosystems
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-xs font-mono">
          <Search className="w-3.5 h-3.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search chapters or topics..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none w-48 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[500px]">
        {/* Left Sidebar: Chapter List */}
        <div className="lg:col-span-5 border-r border-slate-800 bg-slate-950/60 p-3 overflow-y-auto max-h-[560px]">
          <div className="space-y-1 font-mono text-xs">
            {filteredChapters.map((ch) => {
              const isSelected = ch.number === selectedChapterNum;
              return (
                <button
                  key={ch.number}
                  onClick={() => setSelectedChapterNum(ch.number)}
                  className={`w-full text-left p-3 rounded-lg border transition cursor-pointer flex items-start gap-2.5 ${
                    isSelected
                      ? "bg-purple-950/40 border-purple-500/50 text-purple-200 shadow-lg shadow-purple-500/10"
                      : "bg-slate-900/40 border-slate-800/80 hover:bg-slate-800/60 text-slate-300"
                  }`}
                >
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-purple-300 border border-slate-700 shrink-0">
                    Ch. {ch.number}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold truncate text-slate-100">{ch.title}</div>
                    <div className="text-[11px] text-slate-400 truncate">{ch.titleTh}</div>
                  </div>
                  <ChevronRight className={`w-4 h-4 shrink-0 transition ${isSelected ? "text-purple-400 translate-x-0.5" : "text-slate-600"}`} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Details Panel */}
        <div className="lg:col-span-7 p-6 space-y-6 font-mono text-xs overflow-y-auto max-h-[560px]">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-purple-400 font-bold block mb-1">
              {currentCh.partTitle}
            </span>
            <h3 className="text-xl font-bold text-slate-100 font-sans flex items-center gap-3">
              <span>Chapter {currentCh.number}: {currentCh.title}</span>
              <span className="text-sm font-normal text-slate-400">({currentCh.titleTh})</span>
            </h3>
          </div>

          <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-2">
            <h4 className="text-xs uppercase tracking-wider text-slate-400 font-bold">Executive Chapter Summary:</h4>
            <p className="text-slate-300 text-xs leading-relaxed font-sans">{currentCh.summary}</p>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-cyan-400" />
              Subsections & Core Specifications:
            </h4>
            <div className="space-y-2">
              {currentCh.subsections.map((sub, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg text-slate-200 flex items-start gap-2.5"
                >
                  <span className="w-2 h-2 rounded-full bg-cyan-400 mt-1.5 shrink-0" />
                  <span className="font-sans text-xs">{sub}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Special Visual Formula Card for Chapter 4 & 6 */}
          {currentCh.number === 4 && (
            <div className="p-4 bg-purple-950/30 border border-purple-500/40 rounded-lg text-purple-200 space-y-2">
              <div className="font-bold text-xs uppercase tracking-wider text-purple-300 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-purple-400" /> Planck Quantum Energy Analog (E = h · f)
              </div>
              <p className="text-xs text-purple-200/90 font-sans">
                System capacity and resonance harmonic scores are calculated via <code className="text-purple-300 font-mono font-bold">E = h · f</code>, where <code className="text-purple-300 font-mono">h = 11.675</code> is the Ekadonis scaling constant and <code className="text-purple-300 font-mono">f</code> is the frame transmission frequency.
              </p>
            </div>
          )}

          {currentCh.number === 6 && (
            <div className="p-4 bg-cyan-950/30 border border-cyan-500/40 rounded-lg text-cyan-200 space-y-2">
              <div className="font-bold text-xs uppercase tracking-wider text-cyan-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-cyan-400" /> S.E.33 16-Byte Header Binary Architecture
              </div>
              <pre className="p-3 bg-slate-950 rounded border border-slate-800 text-[11px] text-cyan-300 overflow-x-auto">
{`+-------------------+-------------------+-------------------------------+
| Magic Byte (0x33) | Version (0x01)    | Sequence ID (uint64, 8B)      |
| Payload Type (1B) | Flags (State 1B)  | Payload Length (uint32, 4B)   |
+-------------------+-------------------+-------------------------------+
|                      RESONANCE PAYLOAD DATA                           |
|                      (Variable Size Dynamic Vector)                   |
+-----------------------------------------------------------------------+
|                      FNV-1a 64-BIT CHECKSUM (8 Bytes)                 |
+-----------------------------------------------------------------------+`}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
