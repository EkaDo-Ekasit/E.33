import { sha256Hex } from "./populationGenetics";

export const STUB_VALUE_S66 = "PENDING_RAW_TEXT_STUB_S66";
export const LITERARY_SOURCE_TITLE = "ANOTHER LIFE วรรณกรรมสถาปัตยกรรมEKadonis";
export const ANOTHER_LIFE_STUBS_STORAGE_KEY = "ekadonis_another_life_records_1_25_v1";

export type AnotherLifeRecordsMap = Record<number, string>;

export interface AnotherLifeStubsMetadataPayload {
  state: "S_66";
  literary_source: string;
  cite: "Notebook sources";
  record_range: "1..25";
  count: number;
  raw_text_supplied_in_chat: boolean;
  stub_value: string;
  policy: "ADD_MORE_NEVER_ERASE";
  epistemic_status:
    | "OPEN_PENDING_RAW_TEXT_FROM_NOTEBOOK_SOURCE"
    | "PARTIALLY_HYDRATED_PENDING_REMAINING_RECORDS"
    | "HYDRATED_LOCAL_UNVERIFIED";
  records_sha256: string;
  records: Record<string, string>;
}

export function generateAnotherLifeRecords1To25(
  stubValue: string = STUB_VALUE_S66
): AnotherLifeRecordsMap {
  const records: AnotherLifeRecordsMap = {};
  for (let idx = 1; idx <= 25; idx++) {
    records[idx] = stubValue;
  }
  return records;
}

export const ANOTHER_LIFE_RECORDS_1_25: AnotherLifeRecordsMap =
  generateAnotherLifeRecords1To25();

export function getSortedRecordEntries(
  records: AnotherLifeRecordsMap = ANOTHER_LIFE_RECORDS_1_25
): Array<[number, string]> {
  return Object.entries(records)
    .map(([k, v]) => [Number(k), String(v)] as [number, string])
    .filter(([k]) => Number.isInteger(k) && k >= 1 && k <= 25)
    .sort((a, b) => a[0] - b[0]);
}

/**
 * Matches Python `json.dumps([[int(k), v] for k, v in ordered_items], separators=(",", ":"), ensure_ascii=False)`.
 */
export function serializeCanonicalRecords1To25(
  records: AnotherLifeRecordsMap = ANOTHER_LIFE_RECORDS_1_25
): string {
  const orderedItems = getSortedRecordEntries(records);
  return JSON.stringify(orderedItems);
}

export async function computeRecordsSha256(
  records: AnotherLifeRecordsMap = ANOTHER_LIFE_RECORDS_1_25
): Promise<string> {
  const canonical = serializeCanonicalRecords1To25(records);
  return sha256Hex(canonical);
}

export async function buildAnotherLifeStubsPayload(options?: {
  records?: AnotherLifeRecordsMap;
  includeMetadata?: boolean;
}): Promise<AnotherLifeStubsMetadataPayload | Record<string, string>> {
  const sourceRecords = options?.records ?? ANOTHER_LIFE_RECORDS_1_25;
  const includeMetadata = options?.includeMetadata ?? true;
  const orderedItems = getSortedRecordEntries(sourceRecords);

  const orderedRecords: Record<string, string> = {};
  for (const [k, v] of orderedItems) {
    orderedRecords[String(k)] = v;
  }

  if (!includeMetadata) {
    return orderedRecords;
  }

  const filledCount = orderedItems.filter(
    ([, value]) => value.trim().length > 0 && value !== STUB_VALUE_S66
  ).length;
  const epistemicStatus: AnotherLifeStubsMetadataPayload["epistemic_status"] =
    filledCount === 0
      ? "OPEN_PENDING_RAW_TEXT_FROM_NOTEBOOK_SOURCE"
      : filledCount < orderedItems.length
        ? "PARTIALLY_HYDRATED_PENDING_REMAINING_RECORDS"
        : "HYDRATED_LOCAL_UNVERIFIED";

  const recordsSha256 = await computeRecordsSha256(sourceRecords);

  return {
    state: "S_66",
    literary_source: LITERARY_SOURCE_TITLE,
    cite: "Notebook sources",
    record_range: "1..25",
    count: orderedItems.length,
    raw_text_supplied_in_chat: false,
    stub_value: STUB_VALUE_S66,
    policy: "ADD_MORE_NEVER_ERASE",
    epistemic_status: epistemicStatus,
    records_sha256: recordsSha256,
    records: orderedRecords,
  };
}

export async function exportStubsToJsonString(options?: {
  records?: AnotherLifeRecordsMap;
  includeMetadata?: boolean;
}): Promise<string> {
  const payload = await buildAnotherLifeStubsPayload(options);
  return `${JSON.stringify(payload, null, 2)}\n`;
}

export function loadPersistedAnotherLifeStubs(): AnotherLifeRecordsMap {
  const base = generateAnotherLifeRecords1To25();
  try {
    if (typeof localStorage === "undefined") return base;
    const raw = localStorage.getItem(ANOTHER_LIFE_STUBS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return base;

    for (let idx = 1; idx <= 25; idx++) {
      const val = parsed[String(idx)];
      if (typeof val === "string" && val.length > 0) {
        base[idx] = val;
      }
    }
    return base;
  } catch {
    return base;
  }
}

export function savePersistedAnotherLifeStubs(
  records: AnotherLifeRecordsMap
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      ANOTHER_LIFE_STUBS_STORAGE_KEY,
      JSON.stringify(records)
    );
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}
