from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any, Dict

STUB_VALUE_S66 = "PENDING_RAW_TEXT_STUB_S66"
LITERARY_SOURCE_TITLE = "ANOTHER LIFE วรรณกรรมสถาปัตยกรรมEKadonis"


def generate_another_life_records_1_25(
    stub_value: str = STUB_VALUE_S66,
) -> Dict[int, str]:
    records: Dict[int, str] = {}
    for idx in range(1, 26):
        records[idx] = stub_value
    return records


ANOTHER_LIFE_RECORDS_1_25: Dict[int, str] = generate_another_life_records_1_25()


def export_stubs_to_json(
    output_path: str | Path = "stubs_1_25.json",
    records: Dict[int, str] | None = None,
    include_metadata: bool = True,
) -> Path:
    source_records = ANOTHER_LIFE_RECORDS_1_25 if records is None else records
    ordered_items = sorted(source_records.items(), key=lambda kv: int(kv[0]))
    ordered_records: Dict[str, str] = {str(k): v for k, v in ordered_items}

    if include_metadata:
        canon_records = json.dumps(
            [[int(k), v] for k, v in ordered_items],
            separators=(",", ":"),
            ensure_ascii=False,
        ).encode("utf-8")
        payload: Dict[str, Any] = {
            "state": "S_66",
            "literary_source": LITERARY_SOURCE_TITLE,
            "cite": "Notebook sources",
            "record_range": "1..25",
            "count": len(ordered_records),
            "raw_text_supplied_in_chat": False,
            "stub_value": STUB_VALUE_S66,
            "policy": "ADD_MORE_NEVER_ERASE",
            "epistemic_status": "OPEN_PENDING_RAW_TEXT_FROM_NOTEBOOK_SOURCE",
            "records_sha256": hashlib.sha256(canon_records).hexdigest(),
            "records": ordered_records,
        }
    else:
        payload = ordered_records

    out_path = Path(output_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(
        json.dumps(payload, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return out_path.resolve()


if __name__ == "__main__":
    exported = export_stubs_to_json()
    print(f"Exported S_66 stubs to {exported}")
