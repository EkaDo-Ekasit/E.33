import { describe, expect, it } from "vitest";
import {
  ANOTHER_LIFE_RECORDS_1_25,
  ANOTHER_LIFE_STUBS_STORAGE_KEY,
  buildAnotherLifeStubsPayload,
  computeRecordsSha256,
  exportStubsToJsonString,
  generateAnotherLifeRecords1To25,
  LITERARY_SOURCE_TITLE,
  loadPersistedAnotherLifeStubs,
  savePersistedAnotherLifeStubs,
  STUB_VALUE_S66,
} from "../utils/anotherLifeStubs";

describe("AnotherLife Records 1..25 S_66 Stub Exporter", () => {
  it("generates all 25 stub records initialized to PENDING_RAW_TEXT_STUB_S66", () => {
    const generated = generateAnotherLifeRecords1To25();
    const keys = Object.keys(generated).map(Number);
    expect(keys).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    for (const k of keys) {
      expect(generated[k]).toBe(STUB_VALUE_S66);
      expect(ANOTHER_LIFE_RECORDS_1_25[k]).toBe("PENDING_RAW_TEXT_STUB_S66");
    }
  });

  it("matches exact Python canonical SHA-256 and S_66 metadata schema", async () => {
    const sha = await computeRecordsSha256(ANOTHER_LIFE_RECORDS_1_25);
    expect(sha).toBe("750ec4a65f6b4a8068f75b57a808f444ac326620c2876c1af8400f97662ae07c");

    const payload = await buildAnotherLifeStubsPayload({ includeMetadata: true });
    expect("records_sha256" in payload).toBe(true);
    if ("records_sha256" in payload && typeof payload.records === "object") {
      expect(payload.state).toBe("S_66");
      expect(payload.literary_source).toBe(LITERARY_SOURCE_TITLE);
      expect(payload.cite).toBe("Notebook sources");
      expect(payload.record_range).toBe("1..25");
      expect(payload.count).toBe(25);
      expect(payload.raw_text_supplied_in_chat).toBe(false);
      expect(payload.stub_value).toBe(STUB_VALUE_S66);
      expect(payload.policy).toBe("ADD_MORE_NEVER_ERASE");
      expect(payload.epistemic_status).toBe("OPEN_PENDING_RAW_TEXT_FROM_NOTEBOOK_SOURCE");
      expect(payload.records_sha256).toBe(sha);
      expect(payload.records["1"]).toBe(STUB_VALUE_S66);
      expect(payload.records["25"]).toBe(STUB_VALUE_S66);
    }
  });

  it("supports flat record dictionary export when includeMetadata is false", async () => {
    const rawJson = await exportStubsToJsonString({ includeMetadata: false });
    const parsed = JSON.parse(rawJson) as Record<string, string>;
    expect(Object.keys(parsed)).toHaveLength(25);
    expect(parsed["1"]).toBe(STUB_VALUE_S66);
    expect(parsed["25"]).toBe(STUB_VALUE_S66);
    expect("records_sha256" in parsed).toBe(false);
  });

  it("persists hydrated record additions in localStorage without erasing other slots", () => {
    const store = new Map<string, string>();
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;

    (globalThis as { localStorage?: Partial<Storage> }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    try {
      const updated = {
        ...generateAnotherLifeRecords1To25(),
        7: "[Record #7] Verbatim NotebookLM entry",
      };
      savePersistedAnotherLifeStubs(updated);
      expect(store.has(ANOTHER_LIFE_STUBS_STORAGE_KEY)).toBe(true);

      const loaded = loadPersistedAnotherLifeStubs();
      expect(loaded[7]).toBe("[Record #7] Verbatim NotebookLM entry");
      expect(loaded[1]).toBe(STUB_VALUE_S66);
      expect(loaded[25]).toBe(STUB_VALUE_S66);
    } finally {
      if (prevStorage === undefined) {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      } else {
        (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
      }
    }
  });
});
