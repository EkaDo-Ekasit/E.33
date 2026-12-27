import {
  SE33_MAGIC_BYTE,
  SE33_VERSION_BYTE,
  SE33_HEADER_SIZE,
  SE33_CHECKSUM_SIZE,
  PayloadType,
  SE33ParsedHeader,
  SE33Flags,
  SE33FrameData,
} from "../types/se33";

// FNV-1a 64-bit constants
const FNV_OFFSET_BASIS = 14695981039346656037n;
const FNV_PRIME = 1099511628211n;
const MASK_64BIT = 0xffffffffffffffffn;

/**
 * Calculates FNV-1a 64-bit hash over byte slice
 */
export function calculateFNV1a64(data: Uint8Array): bigint {
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < data.length; i++) {
    hash ^= BigInt(data[i]);
    hash = (hash * FNV_PRIME) & MASK_64BIT;
  }
  return hash;
}

/**
 * Calculates CRC32 over byte slice
 */
export function calculateCRC32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    const byte = data[i];
    crc ^= byte;
    for (let j = 0; j < 8; j++) {
      if ((crc & 1) !== 0) {
        crc = (crc >>> 1) ^ 0xedb88320;
      } else {
        crc = crc >>> 1;
      }
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Converts BigInt sequence ID to 8 bytes in Big-Endian format
 */
export function bigIntToUint8Array64BE(value: bigint): Uint8Array {
  const buf = new Uint8Array(8);
  const view = new DataView(buf.buffer);
  view.setBigUint64(0, BigInt(value), false); // false = Big-Endian
  return buf;
}

/**
 * Converts Uint32 to 4 bytes Big-Endian
 */
export function uint32ToUint8ArrayBE(value: number): Uint8Array {
  const buf = new Uint8Array(4);
  const view = new DataView(buf.buffer);
  view.setUint32(0, value, false);
  return buf;
}

/**
 * Parses 8-bit flag byte into boolean structure
 */
export function parseFlags(flagByte: number): SE33Flags {
  return {
    active: (flagByte & 0x01) !== 0,
    encrypted: (flagByte & 0x02) !== 0,
    resonant: (flagByte & 0x04) !== 0,
    holdState: (flagByte & 0x08) !== 0,
    emergency: (flagByte & 0x10) !== 0,
    compressed: (flagByte & 0x20) !== 0,
    reserved1: (flagByte & 0x40) !== 0,
    reserved2: (flagByte & 0x80) !== 0,
  };
}

/**
 * Packs S.E.33 Frame into raw binary Uint8Array
 */
export function encodeSE33Frame(options: {
  sequenceId: bigint;
  payloadType: PayloadType | number;
  flags: number;
  payload: Uint8Array;
  corruptMagic?: boolean;
  corruptChecksum?: boolean;
  overridePayloadLen?: number;
}): Uint8Array {
  const {
    sequenceId,
    payloadType,
    flags,
    payload,
    corruptMagic = false,
    corruptChecksum = false,
    overridePayloadLen,
  } = options;

  const payloadLen = overridePayloadLen !== undefined ? overridePayloadLen : payload.length;
  const totalLength = SE33_HEADER_SIZE + payload.length + SE33_CHECKSUM_SIZE;
  const buffer = new Uint8Array(totalLength);
  const view = new DataView(buffer.buffer);

  // 1. Magic Byte (1 byte)
  buffer[0] = corruptMagic ? 0x00 : SE33_MAGIC_BYTE;

  // 2. Version Byte (1 byte)
  buffer[1] = SE33_VERSION_BYTE;

  // 3. Sequence ID (8 bytes Big-Endian uint64)
  view.setBigUint64(2, BigInt(sequenceId), false);

  // 4. Payload Type (1 byte)
  buffer[10] = payloadType;

  // 5. Flags (1 byte)
  buffer[11] = flags;

  // 6. Payload Length (4 bytes Big-Endian uint32)
  view.setUint32(12, payloadLen, false);

  // 7. Copy Payload
  buffer.set(payload, SE33_HEADER_SIZE);

  // 8. Calculate FNV-1a Checksum over Header + Payload
  const contentToHash = buffer.subarray(0, SE33_HEADER_SIZE + payload.length);
  let checksum = calculateFNV1a64(contentToHash);

  if (corruptChecksum) {
    checksum = checksum ^ 0xffffffffffffffffn; // Corrupt hash
  }

  // 9. Write 64-bit Checksum at the end
  view.setBigUint64(SE33_HEADER_SIZE + payload.length, checksum, false);

  return buffer;
}

/**
 * Unpacks and validates a binary buffer into SE33FrameData
 */
export function decodeSE33Frame(
  buffer: Uint8Array,
  sourceNode: string = "NODE_01_PRIMARY"
): SE33FrameData {
  const nowNs = BigInt(Date.now()) * 1000000n;
  const dateStr = new Date().toISOString().replace("T", " ").substring(0, 19);

  if (buffer.length < SE33_HEADER_SIZE + SE33_CHECKSUM_SIZE) {
    return {
      id: `frame_${Math.random().toString(36).substring(2, 9)}`,
      timestampNs: nowNs,
      formattedTime: dateStr,
      rawBuffer: buffer,
      header: {
        magic: buffer[0] || 0,
        version: buffer[1] || 0,
        sequenceId: 0n,
        payloadType: 0,
        flags: 0,
        payloadLength: 0,
      },
      flagsParsed: parseFlags(0),
      payload: new Uint8Array(0),
      payloadText: "",
      checksum: 0n,
      expectedChecksum: 0n,
      isValid: false,
      statusMessage: "Buffer Underflow: Frame too short for S.E.33 header.",
      corruptionType: "TRUNCATED",
      sourceNode,
      latencyNs: Math.floor(Math.random() * 450) + 120,
    };
  }

  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  const magic = buffer[0];
  const version = buffer[1];
  const sequenceId = view.getBigUint64(2, false);
  const payloadType = buffer[10];
  const flags = buffer[11];
  const payloadLength = view.getUint32(12, false);

  const header: SE33ParsedHeader = {
    magic,
    version,
    sequenceId,
    payloadType,
    flags,
    payloadLength,
  };

  const expectedPayloadEnd = SE33_HEADER_SIZE + payloadLength;
  const expectedTotalLen = expectedPayloadEnd + SE33_CHECKSUM_SIZE;

  let isValid = true;
  let statusMessage = "VALID: S.E.33 Frame verified and aligned.";
  let corruptionType: SE33FrameData["corruptionType"] = "NONE";

  if (magic !== SE33_MAGIC_BYTE) {
    isValid = false;
    corruptionType = "MAGIC_BYTE";
    statusMessage = `INVALID MAGIC BYTE: Expected 0x33, got 0x${magic.toString(16).padStart(2, "0").toUpperCase()}`;
  }

  if (buffer.length < expectedTotalLen) {
    isValid = false;
    corruptionType = "INVALID_LEN";
    statusMessage = `PAYLOAD LENGTH MISMATCH: Declared ${payloadLength}B, total buffer ${buffer.length}B`;
  }

  const actualPayload = buffer.subarray(
    SE33_HEADER_SIZE,
    Math.min(expectedPayloadEnd, buffer.length - SE33_CHECKSUM_SIZE)
  );

  const checksumOffset = buffer.length - SE33_CHECKSUM_SIZE;
  const checksum = view.getBigUint64(checksumOffset, false);

  const hashedRegion = buffer.subarray(0, checksumOffset);
  const expectedChecksum = calculateFNV1a64(hashedRegion);

  if (checksum !== expectedChecksum && isValid) {
    isValid = false;
    corruptionType = "CHECKSUM";
    statusMessage = "CHECKSUM MISMATCH: FNV-1a Hash verification failed.";
  }

  // Decode payload text
  let payloadText = "";
  let payloadParsed: any = null;
  try {
    const decoder = new TextDecoder("utf-8");
    payloadText = decoder.decode(actualPayload);
    if (payloadText.startsWith("{") || payloadText.startsWith("[")) {
      payloadParsed = JSON.parse(payloadText);
    }
  } catch (e) {
    payloadText = `[Raw Binary ${actualPayload.length} bytes]`;
  }

  return {
    id: `frame_${sequenceId.toString()}_${Math.random().toString(36).substring(2, 6)}`,
    timestampNs: nowNs,
    formattedTime: dateStr,
    rawBuffer: buffer,
    header,
    flagsParsed: parseFlags(flags),
    payload: actualPayload,
    payloadText,
    payloadParsed,
    checksum,
    expectedChecksum,
    isValid,
    statusMessage,
    corruptionType,
    sourceNode,
    latencyNs: Math.floor(Math.random() * 320) + 80,
  };
}

/**
 * Formats byte buffer to Hex string with spacing
 */
export function bytesToHex(bytes: Uint8Array, groupSize: number = 1): string {
  const hexes: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    hexes.push(bytes[i].toString(16).padStart(2, "0").toUpperCase());
  }
  if (groupSize === 0) return hexes.join("");
  return hexes.join(" ");
}

/**
 * Formats byte to 8-bit binary string
 */
export function byteToBinaryString(byte: number): string {
  return byte.toString(2).padStart(8, "0");
}

/**
 * Creates pre-configured sample frames
 */
export function createSampleFrames(): SE33FrameData[] {
  let seq = 1001n;

  // 1. Heartbeat frame
  const heartbeatJson = JSON.stringify({
    node: "ALPHA_NODE_01",
    status: "OPTIMAL",
    cpu_load: 0.14,
    mem_mb: 128.4,
    temp_c: 38.2,
  });
  const hbFrame = encodeSE33Frame({
    sequenceId: seq++,
    payloadType: PayloadType.HEARTBEAT,
    flags: 0x05, // active + resonant
    payload: new TextEncoder().encode(heartbeatJson),
  });

  // 2. State Sync frame
  const stateJson = JSON.stringify({
    symbol: "BTC-USDT.S.E.33",
    vwap_base: 68420.5,
    volatility_envelope: [68100.0, 68740.0],
    state_vector: 1, // Long
    resonance_score: 0.984,
  });
  const stateFrame = encodeSE33Frame({
    sequenceId: seq++,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x01, // active
    payload: new TextEncoder().encode(stateJson),
  });

  // 3. Command frame (Hold execution)
  const cmdJson = JSON.stringify({
    command: "HOLD_EXECUTION",
    trigger: "FIREMANS_SWITCH",
    scope: "CONVOY_ALL",
    override_code: "210_EKADONIS",
  });
  const cmdFrame = encodeSE33Frame({
    sequenceId: seq++,
    payloadType: PayloadType.COMMAND,
    flags: 0x0d, // active + resonant + hold
    payload: new TextEncoder().encode(cmdJson),
  });

  // 4. Bio Telemetry frame (Heart rate & BIA)
  const bioJson = JSON.stringify({
    heart_rate_bpm: 72,
    bia_impedance_ohms: 540.2,
    resonance_e_hf: 11.675,
    ventricle_chambers: 5,
    status: "RESONANT_EQUILIBRIUM",
  });
  const bioFrame = encodeSE33Frame({
    sequenceId: seq++,
    payloadType: PayloadType.BIO_TELEMETRY,
    flags: 0x05, // active + resonant
    payload: new TextEncoder().encode(bioJson),
  });

  // 5. Pine Script v6 Signal frame
  const pineJson = JSON.stringify({
    version: "0x01",
    magic: "0x33",
    seq: 1728000000,
    state: 1,
    price: 68450.25,
    sym: "EKAD_THz",
  });
  const pineFrame = encodeSE33Frame({
    sequenceId: seq++,
    payloadType: PayloadType.PINE_SCRIPT_SIGNAL,
    flags: 0x01,
    payload: new TextEncoder().encode(pineJson),
  });

  // 6. Corrupted Frame example (for testing inspector verification)
  const corruptedMagicFrame = encodeSE33Frame({
    sequenceId: seq++,
    payloadType: PayloadType.COMMAND,
    flags: 0x10, // emergency
    payload: new TextEncoder().encode('{"error":"INJECTED_CORRUPTED_MAGIC"}'),
    corruptMagic: true,
  });

  return [
    decodeSE33Frame(hbFrame, "ALPHA_NODE_01"),
    decodeSE33Frame(stateFrame, "MARKET_TELEMETRY_ENGINE"),
    decodeSE33Frame(cmdFrame, "SOVEREIGN_GOVERNANCE_KERNEL"),
    decodeSE33Frame(bioFrame, "BIO_ELECTRICAL_SENSOR"),
    decodeSE33Frame(pineFrame, "TRADINGVIEW_PINE_V6"),
    decodeSE33Frame(corruptedMagicFrame, "TEST_CORRUPTION_NODE"),
  ];
}
