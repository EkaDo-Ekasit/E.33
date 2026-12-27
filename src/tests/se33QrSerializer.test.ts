import { describe, expect, it } from "vitest";
import QRCode from "qrcode";
import { createSampleFrames, encodeSE33Frame, decodeSE33Frame } from "../utils/se33Protocol";
import { PayloadType } from "../types/se33";
import {
  buildQrMatrix,
  parseSE33QrPayload,
  serializeSE33FrameForQr,
} from "../utils/se33QrSerializer";

describe("S.E.33 Frame QR Serializer & Physical Handoff", () => {
  it("serializes a valid S.E.33 frame as binary URI and round-trips identically", () => {
    const samples = createSampleFrames();
    const validFrame = samples[0];

    const serialized = serializeSE33FrameForQr(validFrame, "binary_uri");
    expect(serialized.content.startsWith("se33://v1/3301")).toBe(true);
    expect(serialized.byteLength).toBeGreaterThan(24);
    expect(serialized.truncated).toBe(false);

    const decoded = parseSE33QrPayload(serialized.content);
    expect(decoded.isValid).toBe(true);
    expect(decoded.header.sequenceId).toBe(validFrame.header.sequenceId);
    expect(decoded.header.payloadType).toBe(validFrame.header.payloadType);
    expect(decoded.checksum).toBe(validFrame.checksum);
    expect(decoded.payloadText).toBe(validFrame.payloadText);
  });

  it("serializes and preserves corrupted magic-byte frames in json_envelope format", () => {
    const badRaw = encodeSE33Frame({
      sequenceId: 4242n,
      payloadType: PayloadType.COMMAND,
      flags: 0x10,
      payload: new TextEncoder().encode('{"halt":true}'),
      corruptMagic: true,
    });
    const badFrame = decodeSE33Frame(badRaw, "CORRUPTION_PROBE");

    const serialized = serializeSE33FrameForQr(badFrame, "json_envelope");
    const parsedJson = JSON.parse(serialized.content);
    expect(parsedJson.protocol).toBe("S.E.33");
    expect(parsedJson.seq).toBe("4242");
    expect(parsedJson.isValid).toBe(false);

    const roundTrip = parseSE33QrPayload(serialized.content);
    expect(roundTrip.isValid).toBe(false);
    expect(roundTrip.corruptionType).toBe("MAGIC_BYTE");
    expect(roundTrip.sourceNode).toBe("CORRUPTION_PROBE");
  });

  it("builds a valid QR boolean matrix and SVG output", async () => {
    const frame = createSampleFrames()[3];
    const serialized = serializeSE33FrameForQr(frame, "binary_uri");

    const matrix = buildQrMatrix(serialized.content, "M");
    expect(matrix.size).toBeGreaterThanOrEqual(21);
    expect(matrix.version).toBeGreaterThanOrEqual(1);
    expect(matrix.rows).toHaveLength(matrix.size);
    // Top-left 7x7 finder pattern corners must be dark
    expect(matrix.rows[0][0]).toBe(true);
    expect(matrix.rows[0][6]).toBe(true);
    expect(matrix.rows[6][0]).toBe(true);

    const svg = await QRCode.toString(serialized.content, { type: "svg" });
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
  });
});
