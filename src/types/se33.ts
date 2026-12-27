/**
 * S.E.33 Binary Protocol Type Definitions & Structures
 * High-Dimensional Ecosystem Protocol Specs
 */

export const SE33_MAGIC_BYTE = 0x33;
export const SE33_VERSION_BYTE = 0x01;
export const SE33_HEADER_SIZE = 16; // 1 + 1 + 8 + 1 + 1 + 4 bytes
export const SE33_CHECKSUM_SIZE = 8; // 8 bytes (64-bit uint)

export enum PayloadType {
  HEARTBEAT = 0x01,
  STATE_SYNC = 0x02,
  COMMAND = 0x03,
  BIO_TELEMETRY = 0x04,
  PINE_SCRIPT_SIGNAL = 0x05,
}

export const PAYLOAD_TYPE_LABELS: Record<PayloadType, string> = {
  [PayloadType.HEARTBEAT]: "0x01 HEARTBEAT",
  [PayloadType.STATE_SYNC]: "0x02 STATE_SYNC",
  [PayloadType.COMMAND]: "0x03 COMMAND",
  [PayloadType.BIO_TELEMETRY]: "0x04 BIO_TELEMETRY",
  [PayloadType.PINE_SCRIPT_SIGNAL]: "0x05 PINE_SCRIPT_SIGNAL",
};

export interface SE33ParsedHeader {
  magic: number; // 1 byte (0x33 expected)
  version: number; // 1 byte (0x01 expected)
  sequenceId: bigint; // 8 bytes (uint64)
  payloadType: PayloadType | number; // 1 byte
  flags: number; // 1 byte
  payloadLength: number; // 4 bytes (uint32)
}

export interface SE33Flags {
  active: boolean; // Bit 0 (0x01)
  encrypted: boolean; // Bit 1 (0x02)
  resonant: boolean; // Bit 2 (0x04)
  holdState: boolean; // Bit 3 (0x08)
  emergency: boolean; // Bit 4 (0x10)
  compressed: boolean; // Bit 5 (0x20)
  reserved1: boolean; // Bit 6 (0x40)
  reserved2: boolean; // Bit 7 (0x80)
}

export interface SE33FrameData {
  id: string;
  timestampNs: bigint;
  formattedTime: string;
  rawBuffer: Uint8Array;
  header: SE33ParsedHeader;
  flagsParsed: SE33Flags;
  payload: Uint8Array;
  payloadText: string;
  payloadParsed?: any;
  checksum: bigint;
  expectedChecksum: bigint;
  isValid: boolean;
  statusMessage: string;
  corruptionType?: "MAGIC_BYTE" | "CHECKSUM" | "TRUNCATED" | "INVALID_LEN" | "NONE";
  sourceNode: string;
  latencyNs: number;
}

export type HeartRateUnit = "BPM" | "BPS" | "MS_INTERVAL";

export interface HeartRateEntry {
  bpm: number;
  timestamp: string;
  note?: string;
  bioResonance: number;
}

export type CodeLanguage =
  | "python"
  | "go"
  | "csharp"
  | "pinescript"
  | "sage_husa"
  | "subprocess_wrapper";
