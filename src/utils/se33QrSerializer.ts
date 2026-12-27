import QRCode from "qrcode";
import { PAYLOAD_TYPE_LABELS, PayloadType, SE33FrameData } from "../types/se33";
import { bytesToHex, decodeSE33Frame } from "./se33Protocol";

export type QrSerializationFormat = "binary_uri" | "json_envelope";
export type QrErrorCorrection = "L" | "M" | "Q" | "H";

export interface SerializedSE33Qr {
  format: QrSerializationFormat;
  content: string;
  byteLength: number;
  rawHex: string;
  truncated: boolean;
  maxRecommendedBytes: number;
}

export interface QrMatrixModel {
  size: number;
  version: number;
  rows: boolean[][];
}

const MAX_QR_BYTE_BUDGET = 2200;

export function hexToBytes(hex: string): Uint8Array {
  const cleaned = hex.replace(/[^0-9a-fA-F]/g, "");
  if (cleaned.length === 0 || cleaned.length % 2 !== 0) {
    throw new Error("Invalid hexadecimal byte string.");
  }
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Serializes an S.E.33 binary frame into a compact, scannable payload for physical device handoff.
 * - "binary_uri": `se33://v1/<HEX>` preserving raw header + payload + 64-bit FNV-1a checksum bit-for-bit.
 * - "json_envelope": Self-describing structured JSON envelope containing metadata and `rawHex`.
 */
export function serializeSE33FrameForQr(
  frame: SE33FrameData,
  format: QrSerializationFormat = "binary_uri"
): SerializedSE33Qr {
  const rawHex = bytesToHex(frame.rawBuffer, 0);

  if (format === "binary_uri") {
    const content = `se33://v1/${rawHex}`;
    const byteLength = new TextEncoder().encode(content).length;
    return {
      format,
      content,
      byteLength,
      rawHex,
      truncated: byteLength > MAX_QR_BYTE_BUDGET,
      maxRecommendedBytes: MAX_QR_BYTE_BUDGET,
    };
  }

  const typeLabel =
    PAYLOAD_TYPE_LABELS[frame.header.payloadType as PayloadType] ??
    `0x${frame.header.payloadType.toString(16).padStart(2, "0").toUpperCase()}`;

  const envelope: Record<string, unknown> = {
    protocol: "S.E.33",
    magic: `0x${frame.header.magic.toString(16).padStart(2, "0").toUpperCase()}`,
    version: frame.header.version,
    seq: frame.header.sequenceId.toString(),
    type: typeLabel,
    flags: `0x${frame.header.flags.toString(16).padStart(2, "0").toUpperCase()}`,
    isValid: frame.isValid,
    checksum: `0x${frame.checksum.toString(16).padStart(16, "0").toUpperCase()}`,
    sourceNode: frame.sourceNode,
    rawHex,
    payload: frame.payloadParsed ?? frame.payloadText,
  };

  let content = JSON.stringify(envelope);
  let byteLength = new TextEncoder().encode(content).length;
  let truncated = false;

  // Fallback: omit duplicated parsed payload text if frame approaches QR capacity, keeping rawHex intact
  if (byteLength > MAX_QR_BYTE_BUDGET) {
    delete envelope.payload;
    envelope.payloadOmittedForQrCapacity = true;
    content = JSON.stringify(envelope);
    byteLength = new TextEncoder().encode(content).length;
    truncated = true;
  }

  return {
    format,
    content,
    byteLength,
    rawHex,
    truncated,
    maxRecommendedBytes: MAX_QR_BYTE_BUDGET,
  };
}

/**
 * Decodes a scanned QR string (binary URI or JSON envelope) back into a verified SE33FrameData instance.
 */
export function parseSE33QrPayload(qrContent: string): SE33FrameData {
  const trimmed = qrContent.trim();
  if (trimmed.startsWith("se33://v1/")) {
    const hexPart = trimmed.slice("se33://v1/".length);
    const bytes = hexToBytes(hexPart);
    return decodeSE33Frame(bytes, "QR_HANDOFF_SCANNER");
  }

  const parsed = JSON.parse(trimmed) as { rawHex?: unknown; sourceNode?: unknown };
  if (typeof parsed.rawHex !== "string") {
    throw new Error("QR JSON envelope missing rawHex field.");
  }
  const bytes = hexToBytes(parsed.rawHex);
  const sourceNode =
    typeof parsed.sourceNode === "string" && parsed.sourceNode.length > 0
      ? parsed.sourceNode
      : "QR_HANDOFF_SCANNER";
  return decodeSE33Frame(bytes, sourceNode);
}

/**
 * Synchronously generates a QR boolean matrix model via `qrcode` for deterministic SVG rendering.
 */
export function buildQrMatrix(
  content: string,
  errorCorrectionLevel: QrErrorCorrection = "M"
): QrMatrixModel {
  const qr = QRCode.create(content, { errorCorrectionLevel });
  const size = qr.modules.size;
  const rows: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(Boolean(qr.modules.get(r, c)));
    }
    rows.push(row);
  }
  return {
    size,
    version: qr.version,
    rows,
  };
}
