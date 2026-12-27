import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 41 — ENTITY RELATIONSHIP & VERIFICATION GRAPH]
// SOURCE=USER_MERMAID_FLOWCHART_TD (REV_V2) | NODES=11 (A..K) | EDGES=10
// NO_FABRICATED_DATA=TRUE | VERIFICATION_SEPARATION=STRICT | APPEND_ONLY
// ============================================================================

export const ENTITY_GRAPH_STORAGE_KEY =
  "ekadonis_ns_tc_000001_entity_relationship_graph_v1";

export const ENTITY_GRAPH_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  masterTimeCellCount: 1,
  moduleId: "ENTITY_RELATIONSHIP_VERIFICATION_GRAPH",
  mode: "EVIDENCE_MAPPING_ONLY",
  noFabricatedData: true,
  legalOwnershipAssertion: "DISABLED",
  investmentAdvice: "DISABLED",
  storage: "APPEND_ONLY",
  revision: "V2",
} as const;

export const ENTITY_GRAPH_REVISION_V2_DEDUP_KEY =
  "ENTITY_GRAPH:MERMAID_REVISION_V2_HK_NIVF";

export const ENTITY_GRAPH_REVISION_DELTAS: ReadonlyArray<string> = [
  "E: SBI — BVI → SBI — Hong Kong",
  "F: ตัด GmbH ออก → Stellar Biomolecular Research (Germany)",
  "H: Nusasiri / Stella X → Nusasiri / STELLA X",
  "K: NewGen Global Limited → NewGenIvf Group",
  "B --- C → B --> C (ผู้ก่อตั้งและประธานกลุ่มตามข้อมูลกลุ่ม)",
  "ปรับคำอธิบาย E-.->F, G-.->H, C-.->J, J-.->K เพื่อแยกหลักฐานถือหุ้นและช่วงเวลาให้ชัดขึ้น",
];

export type EntityNodeId =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K";

export type EntityCategory =
  | "ASSOCIATION"
  | "PERSON"
  | "CORPORATE_GROUP"
  | "CLINICAL_BRAND"
  | "RND_ENTITY"
  | "PUBLIC_COMPANY"
  | "HOLDING_ENTITY";

export type EdgeKind =
  | "SOLID_ASSOCIATION" // ---
  | "SOLID_DIRECTED" // -->
  | "DOTTED_REQUIRES_VERIFICATION"; // -.->

export type VerificationStatus =
  | "PUBLIC_DIRECTORY_OR_ACTIVITY"
  | "DOCUMENTED_OR_OWNED"
  | "REQUIRES_VERIFICATION"
  | "TERMINATED_PROPOSAL";

export interface EntityNode {
  id: EntityNodeId;
  title: string;
  subtitle: string;
  jurisdiction: string;
  ticker?: string;
  category: EntityCategory;
  cluster: "A4M_LEADERSHIP" | "EWBG_STELLAR" | "THAI_MEDICAL" | "CAPITAL_MARKETS";
  x: number; // SVG canvas coordinate
  y: number; // SVG canvas coordinate
}

export interface EntityEdge {
  id: string;
  from: EntityNodeId;
  to: EntityNodeId;
  kind: EdgeKind;
  labelTh: string;
  status: VerificationStatus;
  mermaidOperator: "---" | "-->" | "-.->";
  note?: string;
}

export const ENTITY_GRAPH_NODES: ReadonlyArray<EntityNode> = [
  {
    id: "A",
    title: "A4M",
    subtitle: "American Academy of Anti-Aging Medicine",
    jurisdiction: "USA / International",
    category: "ASSOCIATION",
    cluster: "A4M_LEADERSHIP",
    x: 200,
    y: 80,
  },
  {
    id: "B",
    title: "Prof. Dr. Mike Chan",
    subtitle: "Chairman (per A4M profile)",
    jurisdiction: "International",
    category: "PERSON",
    cluster: "A4M_LEADERSHIP",
    x: 520,
    y: 80,
  },
  {
    id: "C",
    title: "European Wellness Biomedical Group",
    subtitle: "EWBG",
    jurisdiction: "International Group",
    category: "CORPORATE_GROUP",
    cluster: "EWBG_STELLAR",
    x: 560,
    y: 220,
  },
  {
    id: "D",
    title: "EW Villa Medica",
    subtitle: "Bangkok / Germany",
    jurisdiction: "Thailand / Germany",
    category: "CLINICAL_BRAND",
    cluster: "EWBG_STELLAR",
    x: 340,
    y: 365,
  },
  {
    id: "E",
    title: "Stellar Biomolecular Innovations Inc.",
    subtitle: "SBI — Hong Kong",
    jurisdiction: "Hong Kong",
    category: "RND_ENTITY",
    cluster: "EWBG_STELLAR",
    x: 820,
    y: 220,
  },
  {
    id: "F",
    title: "Stellar Biomolecular Research",
    subtitle: "Germany",
    jurisdiction: "Germany",
    category: "RND_ENTITY",
    cluster: "EWBG_STELLAR",
    x: 690,
    y: 365,
  },
  {
    id: "G",
    title: "PANACEE Medical Center",
    subtitle: "Thailand",
    jurisdiction: "Thailand",
    category: "CLINICAL_BRAND",
    cluster: "THAI_MEDICAL",
    x: 130,
    y: 260,
  },
  {
    id: "H",
    title: "Nusasiri / STELLA X",
    subtitle: "SET: STELLA",
    jurisdiction: "Thailand (SET)",
    ticker: "SET: STELLA",
    category: "PUBLIC_COMPANY",
    cluster: "THAI_MEDICAL",
    x: 130,
    y: 410,
  },
  {
    id: "I",
    title: "World Medical Alliance",
    subtitle: "Thailand",
    jurisdiction: "Thailand",
    category: "CLINICAL_BRAND",
    cluster: "THAI_MEDICAL",
    x: 130,
    y: 550,
  },
  {
    id: "J",
    title: "European Wellness Investment Holdings",
    subtitle: "EWIHL",
    jurisdiction: "Holding Entity",
    category: "HOLDING_ENTITY",
    cluster: "CAPITAL_MARKETS",
    x: 560,
    y: 500,
  },
  {
    id: "K",
    title: "NewGenIvf Group",
    subtitle: "NASDAQ: NIVF",
    jurisdiction: "NASDAQ",
    ticker: "NASDAQ: NIVF",
    category: "PUBLIC_COMPANY",
    cluster: "CAPITAL_MARKETS",
    x: 820,
    y: 550,
  },
];

export const ENTITY_GRAPH_EDGES: ReadonlyArray<EntityEdge> = [
  {
    id: "E_A_B",
    from: "A",
    to: "B",
    kind: "SOLID_ASSOCIATION",
    mermaidOperator: "---",
    labelTh: "กิจกรรม / การศึกษา / Faculty",
    status: "PUBLIC_DIRECTORY_OR_ACTIVITY",
  },
  {
    id: "E_B_C",
    from: "B",
    to: "C",
    kind: "SOLID_DIRECTED",
    mermaidOperator: "-->",
    labelTh: "ผู้ก่อตั้งและประธานกลุ่มตามข้อมูลกลุ่ม",
    status: "DOCUMENTED_OR_OWNED",
    note: "อ้างอิงตามข้อมูลกลุ่ม (ควรตรวจเทียบทะเบียนนิติบุคคลเพิ่มเติม)",
  },
  {
    id: "E_C_D",
    from: "C",
    to: "D",
    kind: "SOLID_DIRECTED",
    mermaidOperator: "-->",
    labelTh: "เป็นเจ้าของแบรนด์ EW Villa Medica",
    status: "DOCUMENTED_OR_OWNED",
  },
  {
    id: "E_C_F",
    from: "C",
    to: "F",
    kind: "DOTTED_REQUIRES_VERIFICATION",
    mermaidOperator: "-.->",
    labelTh: "ความสัมพันธ์ระดับกลุ่ม / R&D affiliation",
    status: "REQUIRES_VERIFICATION",
  },
  {
    id: "E_E_F",
    from: "E",
    to: "F",
    kind: "DOTTED_REQUIRES_VERIFICATION",
    mermaidOperator: "-.->",
    labelTh: "ระบุว่าทำงานร่วมกับทีม R&D ในเยอรมนี — ยังไม่ใช่หลักฐานถือหุ้น",
    status: "REQUIRES_VERIFICATION",
    note: "ยังไม่ใช่หลักฐานถือหุ้น ห้ามสันนิษฐานกรรมสิทธิ์จนกว่าจะมีทะเบียนนิติบุคคลยืนยัน",
  },
  {
    id: "E_A_G",
    from: "A",
    to: "G",
    kind: "SOLID_ASSOCIATION",
    mermaidOperator: "---",
    labelTh: "แพทย์มีรายชื่อใน A4M Directory",
    status: "PUBLIC_DIRECTORY_OR_ACTIVITY",
  },
  {
    id: "E_G_H",
    from: "G",
    to: "H",
    kind: "DOTTED_REQUIRES_VERIFICATION",
    mermaidOperator: "-.->",
    labelTh: "ความเชื่อมโยงผ่านประวัติธุรกิจ Panacee — ต้องแยกนิติบุคคลและช่วงเวลา",
    status: "REQUIRES_VERIFICATION",
    note: "ต้องแยกนิติบุคคลและช่วงเวลาของธุรกรรมให้ชัดเจน",
  },
  {
    id: "E_H_I",
    from: "H",
    to: "I",
    kind: "SOLID_DIRECTED",
    mermaidOperator: "-->",
    labelTh: "ธุรกิจสุขภาพผ่านบริษัทย่อย",
    status: "DOCUMENTED_OR_OWNED",
  },
  {
    id: "E_C_J",
    from: "C",
    to: "J",
    kind: "DOTTED_REQUIRES_VERIFICATION",
    mermaidOperator: "-.->",
    labelTh: "ความสัมพันธ์ระดับกลุ่มกับ EWIHL — ต้องตรวจเอกสารผู้ถือหุ้น",
    status: "REQUIRES_VERIFICATION",
    note: "ต้องตรวจเอกสารผู้ถือหุ้นและทะเบียนนิติบุคคลแยกต่างหาก",
  },
  {
    id: "E_J_K",
    from: "J",
    to: "K",
    kind: "DOTTED_REQUIRES_VERIFICATION",
    mermaidOperator: "-.->",
    labelTh: "ข้อเสนอ Reverse Merger — ยุติ 31 มี.ค. 2025",
    status: "TERMINATED_PROPOSAL",
    note: "TERMINATED_DATE=2025-03-31 (ข้อเสนอยุติแล้ว ดีลไม่เกิดขึ้นจริง)",
  },
];

export const RAW_MERMAID_SOURCE = `flowchart TD
    A["A4M<br/>American Academy of Anti-Aging Medicine"]
    B["Prof. Dr. Mike Chan"]
    C["European Wellness Biomedical Group<br/>EWBG"]
    D["EW Villa Medica<br/>Bangkok / Germany"]
    E["Stellar Biomolecular Innovations Inc.<br/>SBI — Hong Kong"]
    F["Stellar Biomolecular Research<br/>Germany"]
    G["PANACEE Medical Center<br/>Thailand"]
    H["Nusasiri / STELLA X<br/>SET: STELLA"]
    I["World Medical Alliance<br/>Thailand"]
    J["European Wellness Investment Holdings<br/>EWIHL"]
    K["NewGenIvf Group<br/>NASDAQ: NIVF"]

    A ---|"กิจกรรม / การศึกษา / Faculty"| B
    B -->|"ผู้ก่อตั้งและประธานกลุ่มตามข้อมูลกลุ่ม"| C
    C -->|"เป็นเจ้าของแบรนด์ EW Villa Medica"| D
    C -.->|"ความสัมพันธ์ระดับกลุ่ม / R&D affiliation"| F
    E -.->|"ระบุว่าทำงานร่วมกับทีม R&D ในเยอรมนี<br/>ยังไม่ใช่หลักฐานถือหุ้น"| F
    A ---|"แพทย์มีรายชื่อใน A4M Directory"| G
    G -.->|"ความเชื่อมโยงผ่านประวัติธุรกิจ Panacee<br/>ต้องแยกนิติบุคคลและช่วงเวลา"| H
    H -->|"ธุรกิจสุขภาพผ่านบริษัทย่อย"| I
    C -.->|"ความสัมพันธ์ระดับกลุ่มกับ EWIHL<br/>ต้องตรวจเอกสารผู้ถือหุ้น"| J
    J -.->|"ข้อเสนอ Reverse Merger<br/>ยุติ 31 มี.ค. 2025"| K`;

export interface GraphAnalysisSummary {
  totalNodes: number;
  totalEdges: number;
  solidDirectedCount: number;
  solidAssociationCount: number;
  dottedCount: number;
  requiresVerificationCount: number;
  terminatedProposalCount: number;
  connectedComponents: number;
  nodeDegrees: Record<EntityNodeId, number>;
  sourceMermaidSha256: string;
}

export function getEntityNodeById(id: EntityNodeId): EntityNode | undefined {
  return ENTITY_GRAPH_NODES.find((n) => n.id === id);
}

export function getIncidentEdges(nodeId: EntityNodeId): EntityEdge[] {
  return ENTITY_GRAPH_EDGES.filter(
    (e) => e.from === nodeId || e.to === nodeId
  );
}

export function analyzeEntityGraph(
  nodes: ReadonlyArray<EntityNode> = ENTITY_GRAPH_NODES,
  edges: ReadonlyArray<EntityEdge> = ENTITY_GRAPH_EDGES
): GraphAnalysisSummary {
  const degrees = {} as Record<EntityNodeId, number>;
  const adjacency = new Map<EntityNodeId, Set<EntityNodeId>>();
  for (const n of nodes) {
    degrees[n.id] = 0;
    adjacency.set(n.id, new Set());
  }

  let solidDirectedCount = 0;
  let solidAssociationCount = 0;
  let dottedCount = 0;
  let requiresVerificationCount = 0;
  let terminatedProposalCount = 0;

  for (const e of edges) {
    if (e.kind === "SOLID_DIRECTED") solidDirectedCount += 1;
    if (e.kind === "SOLID_ASSOCIATION") solidAssociationCount += 1;
    if (e.kind === "DOTTED_REQUIRES_VERIFICATION") dottedCount += 1;
    if (e.status === "REQUIRES_VERIFICATION") requiresVerificationCount += 1;
    if (e.status === "TERMINATED_PROPOSAL") terminatedProposalCount += 1;

    degrees[e.from] = (degrees[e.from] ?? 0) + 1;
    degrees[e.to] = (degrees[e.to] ?? 0) + 1;
    adjacency.get(e.from)?.add(e.to);
    adjacency.get(e.to)?.add(e.from);
  }

  // BFS for connected components
  const visited = new Set<EntityNodeId>();
  let connectedComponents = 0;
  for (const n of nodes) {
    if (visited.has(n.id)) continue;
    connectedComponents += 1;
    const queue: EntityNodeId[] = [n.id];
    visited.add(n.id);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const nxt of adjacency.get(cur) ?? []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
  }

  return {
    totalNodes: nodes.length,
    totalEdges: edges.length,
    solidDirectedCount,
    solidAssociationCount,
    dottedCount,
    requiresVerificationCount,
    terminatedProposalCount,
    connectedComponents,
    nodeDegrees: degrees,
    sourceMermaidSha256: sha256Hex(RAW_MERMAID_SOURCE),
  };
}

export function findShortestEntityPath(
  start: EntityNodeId,
  end: EntityNodeId,
  edges: ReadonlyArray<EntityEdge> = ENTITY_GRAPH_EDGES
): { found: boolean; nodePath: EntityNodeId[]; edgeIds: string[]; dottedEdgesInPath: number } {
  if (start === end) {
    return { found: true, nodePath: [start], edgeIds: [], dottedEdgesInPath: 0 };
  }

  const adj = new Map<EntityNodeId, Array<{ next: EntityNodeId; edge: EntityEdge }>>();
  for (const e of edges) {
    const a = adj.get(e.from) ?? [];
    a.push({ next: e.to, edge: e });
    adj.set(e.from, a);

    const b = adj.get(e.to) ?? [];
    b.push({ next: e.from, edge: e });
    adj.set(e.to, b);
  }

  const visited = new Set<EntityNodeId>([start]);
  const parent = new Map<EntityNodeId, { prev: EntityNodeId; edge: EntityEdge }>();
  const queue: EntityNodeId[] = [start];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === end) break;
    for (const item of adj.get(cur) ?? []) {
      if (!visited.has(item.next)) {
        visited.add(item.next);
        parent.set(item.next, { prev: cur, edge: item.edge });
        queue.push(item.next);
      }
    }
  }

  if (!visited.has(end)) {
    return { found: false, nodePath: [], edgeIds: [], dottedEdgesInPath: 0 };
  }

  const nodePath: EntityNodeId[] = [end];
  const edgeIds: string[] = [];
  let dottedEdgesInPath = 0;
  let cur: EntityNodeId = end;
  while (cur !== start) {
    const step = parent.get(cur)!;
    edgeIds.unshift(step.edge.id);
    if (step.edge.kind === "DOTTED_REQUIRES_VERIFICATION") {
      dottedEdgesInPath += 1;
    }
    cur = step.prev;
    nodePath.unshift(cur);
  }

  return { found: true, nodePath, edgeIds, dottedEdgesInPath };
}

// ---------- Append-Only SHA-256 Ledger & Export Summary ----------
export interface EntityGraphLedgerEntry {
  seq: number;
  dedupKey: string;
  category: "GRAPH_IMPORT" | "VERIFICATION_NOTE" | "PATH_AUDIT" | "STATUS_UPDATE";
  targetRef: string;
  summary: string;
  recordedAtUtc: string;
  prevHash: string;
  hash: string;
}

export interface EntityGraphExportSummary {
  masterBoard: string;
  moduleId: string;
  totalNodes: number;
  totalEdges: number;
  requiresVerificationCount: number;
  terminatedProposalCount: number;
  connectedComponents: number;
  sourceMermaidSha256: string;
  totalEntries: number;
  valid: boolean;
  headHash: string;
}

function buildPayload(e: Omit<EntityGraphLedgerEntry, "hash">): string {
  return JSON.stringify({
    seq: e.seq,
    dedupKey: e.dedupKey,
    category: e.category,
    targetRef: e.targetRef,
    summary: e.summary,
    recordedAtUtc: e.recordedAtUtc,
    prevHash: e.prevHash,
  });
}

export function createInitialEntityGraphLedger(): EntityGraphLedgerEntry[] {
  const b1: Omit<EntityGraphLedgerEntry, "hash"> = {
    seq: 1,
    dedupKey: "ENTITY_GRAPH:MERMAID_IMPORT_11N_10E",
    category: "GRAPH_IMPORT",
    targetRef: "A..K",
    summary:
      "Initial Mermaid flowchart TD import (v1: 11 nodes, 10 edges; preserved in append-only history prior to v2 refinement).",
    recordedAtUtc: "2026-12-19T05:14:44.000Z",
    prevHash: "GENESIS_NS_TC_000001_ENTITY_GRAPH",
  };
  const h1 = sha256Hex(buildPayload(b1));
  const b2: Omit<EntityGraphLedgerEntry, "hash"> = {
    seq: 2,
    dedupKey: ENTITY_GRAPH_REVISION_V2_DEDUP_KEY,
    category: "STATUS_UPDATE",
    targetRef: "E,F,H,K,B->C",
    summary:
      "Applied Mermaid v2 refinement: E=SBI Hong Kong (from BVI), F=removed GmbH, H=STELLA X, K=NewGenIvf Group (from NewGen Global Limited), B-->C directed, clarified E-.->F not proof of shareholding & J-.->K terminated 2025-03-31.",
    recordedAtUtc: "2026-12-19T06:29:49.000Z",
    prevHash: h1,
  };
  const h2 = sha256Hex(buildPayload(b2));
  return [
    { ...b1, hash: h1 },
    { ...b2, hash: h2 },
  ];
}

export function appendEntityGraphEntry(
  ledger: readonly EntityGraphLedgerEntry[],
  input: {
    category: EntityGraphLedgerEntry["category"];
    targetRef: string;
    summary: string;
    dedupKey?: string;
    nowDate?: Date;
  }
): {
  appended: boolean;
  duplicateBlocked: boolean;
  reason: string;
  ledger: EntityGraphLedgerEntry[];
} {
  const cleanSummary = input.summary.trim();
  const cleanTarget = input.targetRef.trim() || "GLOBAL";
  if (!cleanSummary) {
    return {
      appended: false,
      duplicateBlocked: false,
      reason: "Summary cannot be empty.",
      ledger: [...ledger],
    };
  }
  const dedupKey =
    input.dedupKey?.trim() ||
    `${input.category}:${cleanTarget.toUpperCase()}:${cleanSummary.toUpperCase()}`;
  const isDup = ledger.some(
    (item) =>
      item.dedupKey === dedupKey ||
      (item.category === input.category &&
        item.targetRef === cleanTarget &&
        item.summary === cleanSummary)
  );
  if (isDup) {
    return {
      appended: false,
      duplicateBlocked: true,
      reason: `DUPLICATE_CHECK=ENABLED: Blocked duplicate entry (${dedupKey}).`,
      ledger: [...ledger],
    };
  }

  const prev = ledger[ledger.length - 1];
  const seq = (prev?.seq ?? 0) + 1;
  const now = input.nowDate ?? new Date();
  const base: Omit<EntityGraphLedgerEntry, "hash"> = {
    seq,
    dedupKey,
    category: input.category,
    targetRef: cleanTarget,
    summary: cleanSummary,
    recordedAtUtc: now.toISOString(),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_ENTITY_GRAPH",
  };
  const hash = sha256Hex(buildPayload(base));
  return {
    appended: true,
    duplicateBlocked: false,
    reason: `Appended seq #${seq} (${dedupKey}).`,
    ledger: [...ledger, { ...base, hash }],
  };
}

export function verifyEntityGraphLedger(
  ledger: readonly EntityGraphLedgerEntry[]
): { valid: boolean; totalEntries: number; headHash: string; reason?: string } {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty ledger." };
  }
  const keys = new Set<string>();
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (keys.has(e.dedupKey)) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Dup at seq ${e.seq}` };
    }
    keys.add(e.dedupKey);
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_ENTITY_GRAPH") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Invalid genesis prevHash" };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}` };
    }
    const expected = sha256Hex(
      buildPayload({
        seq: e.seq,
        dedupKey: e.dedupKey,
        category: e.category,
        targetRef: e.targetRef,
        summary: e.summary,
        recordedAtUtc: e.recordedAtUtc,
        prevHash: e.prevHash,
      })
    );
    if (e.hash !== expected) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Hash mismatch at seq ${e.seq}` };
    }
  }
  return { valid: true, totalEntries: ledger.length, headHash: ledger[ledger.length - 1].hash };
}

export function summarizeEntityGraphForExport(
  ledger: readonly EntityGraphLedgerEntry[]
): EntityGraphExportSummary {
  const analysis = analyzeEntityGraph();
  const vfy = verifyEntityGraphLedger(ledger);
  return {
    masterBoard: ENTITY_GRAPH_GOVERNANCE.masterBoard,
    moduleId: ENTITY_GRAPH_GOVERNANCE.moduleId,
    totalNodes: analysis.totalNodes,
    totalEdges: analysis.totalEdges,
    requiresVerificationCount: analysis.requiresVerificationCount,
    terminatedProposalCount: analysis.terminatedProposalCount,
    connectedComponents: analysis.connectedComponents,
    sourceMermaidSha256: analysis.sourceMermaidSha256,
    totalEntries: vfy.totalEntries,
    valid: vfy.valid,
    headHash: vfy.headHash,
  };
}

export function loadPersistedEntityGraphBundle(): {
  ledger: EntityGraphLedgerEntry[];
  summary: EntityGraphExportSummary | null;
} {
  try {
    if (typeof localStorage === "undefined") {
      return { ledger: createInitialEntityGraphLedger(), summary: null };
    }
    const raw = localStorage.getItem(ENTITY_GRAPH_STORAGE_KEY);
    if (!raw) {
      return { ledger: createInitialEntityGraphLedger(), summary: null };
    }
    const parsed = JSON.parse(raw) as {
      ledger?: EntityGraphLedgerEntry[];
      summary?: EntityGraphExportSummary;
    };
    let validLedger =
      Array.isArray(parsed.ledger) &&
      parsed.ledger.length > 0 &&
      verifyEntityGraphLedger(parsed.ledger).valid
        ? parsed.ledger
        : createInitialEntityGraphLedger();
    if (!validLedger.some((e) => e.dedupKey === ENTITY_GRAPH_REVISION_V2_DEDUP_KEY)) {
      const upgraded = appendEntityGraphEntry(validLedger, {
        category: "STATUS_UPDATE",
        targetRef: "E,F,H,K,B->C",
        dedupKey: ENTITY_GRAPH_REVISION_V2_DEDUP_KEY,
        summary:
          "Applied Mermaid v2 refinement: E=SBI Hong Kong (from BVI), F=removed GmbH, H=STELLA X, K=NewGenIvf Group (from NewGen Global Limited), B-->C directed, clarified E-.->F not proof of shareholding & J-.->K terminated 2025-03-31.",
        nowDate: new Date("2026-12-19T06:29:49.000Z"),
      });
      if (upgraded.appended) {
        validLedger = upgraded.ledger;
      }
    }
    return { ledger: validLedger, summary: parsed.summary ?? null };
  } catch {
    return { ledger: createInitialEntityGraphLedger(), summary: null };
  }
}

export function savePersistedEntityGraphBundle(
  ledger: readonly EntityGraphLedgerEntry[],
  summary: EntityGraphExportSummary
): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(
        ENTITY_GRAPH_STORAGE_KEY,
        JSON.stringify({ ledger, summary })
      );
    }
  } catch {
    // ignore
  }
}

export function readPersistedEntityGraphExportSummary(): EntityGraphExportSummary | null {
  return loadPersistedEntityGraphBundle().summary;
}

export function buildEntityGraphSe33Frame(
  ledger: readonly EntityGraphLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const sum = summarizeEntityGraphForExport(ledger);
  const payload = JSON.stringify({
    mod: "ENTITY_GRAPH_EWBG",
    nodes: sum.totalNodes,
    edges: sum.totalEdges,
    verify: sum.requiresVerificationCount,
    term: sum.terminatedProposalCount,
    src: sum.sourceMermaidSha256.slice(0, 16),
    head: sum.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_ENTITY_GRAPH_EWBG");
}

export function runAllEntityGraphSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Exact node & edge counts from Mermaid source (v2: B --> C)
  const analysis = analyzeEntityGraph();
  const nodeE = getEntityNodeById("E");
  const nodeK = getEntityNodeById("K");
  const bToC = ENTITY_GRAPH_EDGES.find((e) => e.id === "E_B_C");
  checks.push({
    id: "EG_01_TOPOLOGY_EXACT",
    label: "11 nodes (A..K) & 10 edges preserved (v2: B-->C, E=HK, K=NewGenIvf Group)",
    passed:
      analysis.totalNodes === 11 &&
      analysis.totalEdges === 10 &&
      analysis.connectedComponents === 1 &&
      analysis.solidDirectedCount === 3 &&
      analysis.solidAssociationCount === 2 &&
      analysis.dottedCount === 5 &&
      nodeE?.jurisdiction === "Hong Kong" &&
      nodeK?.title === "NewGenIvf Group" &&
      bToC?.mermaidOperator === "-->",
    detail: `nodes=${analysis.totalNodes}, dir=${analysis.solidDirectedCount}, assoc=${analysis.solidAssociationCount}, dotted=${analysis.dottedCount}`,
  });

  // 2. Honest verification & termination flags
  const jToK = ENTITY_GRAPH_EDGES.find((e) => e.id === "E_J_K");
  const eToF = ENTITY_GRAPH_EDGES.find((e) => e.id === "E_E_F");
  const cToJ = ENTITY_GRAPH_EDGES.find((e) => e.id === "E_C_J");
  checks.push({
    id: "EG_02_VERIFICATION_SEPARATION",
    label: "Unverified ownership/entity links marked REQUIRES_VERIFICATION; J->K marked TERMINATED_PROPOSAL",
    passed:
      analysis.requiresVerificationCount === 4 &&
      analysis.terminatedProposalCount === 1 &&
      jToK?.status === "TERMINATED_PROPOSAL" &&
      jToK?.labelTh.includes("ยุติ 31 มี.ค. 2025") &&
      eToF?.status === "REQUIRES_VERIFICATION" &&
      eToF?.labelTh.includes("ยังไม่ใช่หลักฐานถือหุ้น") &&
      cToJ?.status === "REQUIRES_VERIFICATION",
    detail: `reqVerify=${analysis.requiresVerificationCount}, terminated=${analysis.terminatedProposalCount}`,
  });

  // 3. Shortest path tracing (A -> K and G -> I)
  const pathAK = findShortestEntityPath("A", "K");
  const pathGI = findShortestEntityPath("G", "I");
  checks.push({
    id: "EG_03_PATH_TRACING",
    label: "Shortest-path tracer connects A..K and G..I while counting unverified dotted hops",
    passed:
      pathAK.found &&
      pathAK.nodePath[0] === "A" &&
      pathAK.nodePath[pathAK.nodePath.length - 1] === "K" &&
      pathAK.dottedEdgesInPath === 2 &&
      pathGI.found &&
      pathGI.nodePath.join("->") === "G->H->I",
    detail: `A->K=${pathAK.nodePath.join("->")} (dotted=${pathAK.dottedEdgesInPath})`,
  });

  // 4. Canonical Mermaid SHA-256 hash
  checks.push({
    id: "EG_04_MERMAID_PROVENANCE_HASH",
    label: "Raw Mermaid source produces deterministic 64-char SHA-256 provenance digest",
    passed: analysis.sourceMermaidSha256.length === 64,
    detail: `sha256=${analysis.sourceMermaidSha256.slice(0, 16)}...`,
  });

  // 5. Append-only SHA-256 ledger duplicate check
  const l0 = createInitialEntityGraphLedger();
  const dup = appendEntityGraphEntry(l0, {
    category: "GRAPH_IMPORT",
    targetRef: "A..K",
    dedupKey: "ENTITY_GRAPH:MERMAID_IMPORT_11N_10E",
    summary: "Duplicate import",
  });
  checks.push({
    id: "EG_05_LEDGER_DUP_GUARD",
    label: "Append-only SHA-256 ledger verifies and rejects duplicate entries",
    passed: !dup.appended && dup.duplicateBlocked && verifyEntityGraphLedger(l0).valid,
    detail: `dupBlocked=${dup.duplicateBlocked}`,
  });

  // 6. S.E.33 frame emission
  const frame = buildEntityGraphSe33Frame(l0, 9981n);
  checks.push({
    id: "EG_06_SE33_FRAME",
    label: "Builds valid S.E.33 telemetry frame (magic 0x33)",
    passed: frame.isValid && frame.header.magic === 0x33,
    detail: `valid=${frame.isValid}, magic=0x${frame.header.magic.toString(16)}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
