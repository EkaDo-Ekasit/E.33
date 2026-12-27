import { describe, expect, it } from "vitest";
import {
  appendStellaAsmEntry,
  buildStellaAsmSe33Frame,
  createInitialStellaAsmLedger,
  emulateStellaStart,
  encodeRecordLittleEndianHex,
  runAllStellaAsmSelfTests,
  STELLA_ASM_GOVERNANCE,
  STELLA_RELATIONS,
  stellaFindEntity,
  stellaValidateRelation,
  verifyRodataStringLengths,
  verifyStellaAsmLedger,
} from "../utils/stellaAarch64Engine";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 44 — STELLA Relationship Research System (AArch64)", () => {
  it("matches exact counts (7 entities, 6 relations, 0 verified, 6 pending) and syscall string lengths (36 & 20)", () => {
    expect(STELLA_ASM_GOVERNANCE.project).toBe("NS-NEBULA-AUTO-CORE-001");
    expect(STELLA_ASM_GOVERNANCE.mode).toBe("RESEARCH_ONLY");
    expect(STELLA_ASM_GOVERNANCE.autoMerge).toBe(false);
    expect(STELLA_ASM_GOVERNANCE.autoDeploy).toBe(false);

    const emu = emulateStellaStart();
    expect(emu.bss.entity_count).toBe(7);
    expect(emu.bss.relation_count).toBe(6);
    expect(emu.bss.verified_count).toBe(0);
    expect(emu.bss.pending_count).toBe(6);
    expect(emu.registers.x0_exitCode).toBe(0);
    expect(emu.stdout[0]).toBe("STELLA RELATIONSHIP RESEARCH SYSTEM");
    expect(emu.stdout[1]).toBe("MODE: RESEARCH_ONLY");

    const lens = verifyRodataStringLengths();
    expect(lens.allMatch).toBe(true);
    expect(lens.systemNameBytes).toBe(36);
    expect(lens.systemModeBytes).toBe(20);
  });

  it("emulates stella_find_entity and stella_validate_relation accurately with 16B little-endian encoding", () => {
    const f1 = stellaFindEntity(1);
    expect(f1.found).toBe(true);
    expect(f1.address).toBe(0x40002000);

    const f4 = stellaFindEntity(4);
    expect(f4.found).toBe(true);
    expect(f4.address).toBe(0x40002030);
    expect(f4.entity?.name).toBe("PSP Specialties");

    const fMissing = stellaFindEntity(99);
    expect(fMissing.found).toBe(false);
    expect(fMissing.address).toBe(0);

    expect(stellaValidateRelation(0).returnX0).toBe(0);
    expect(stellaValidateRelation(STELLA_RELATIONS[0].address).returnX0).toBe(0);
    expect(stellaValidateRelation(STELLA_RELATIONS[3].address).returnX0).toBe(0);

    expect(encodeRecordLittleEndianHex(1, 1, 0, 0)).toBe(
      "01 00 00 00 01 00 00 00 00 00 00 00 00 00 00 00"
    );
  });

  it("enforces SHA-256 ledger dup guard, emits valid S.E.33 frame, updates Export Section [40], and passes 6/6 self-tests", () => {
    const l0 = createInitialStellaAsmLedger();
    expect(verifyStellaAsmLedger(l0).valid).toBe(true);

    const dup = appendStellaAsmEntry(l0, {
      category: "ASM_INIT",
      targetRef: "_start",
      dedupKey: "STELLA_ASM:INIT_7E_6R_0V_6P",
      summary: "Duplicate init",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const frame = buildStellaAsmSe33Frame(l0, 9999n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "stella_aarch64_engine",
      isStreaming: true,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
    });
    expect(md).toContain(
      "[40. NS-TC-000001 STELLA RELATIONSHIP RESEARCH SYSTEM (AArch64)]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllStellaAsmSelfTests().allPassed).toBe(true);
  });
});
