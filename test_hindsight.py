"""Connection, retention, and recall test for Hindsight Cloud integration."""

from __future__ import annotations

import sys

from backend.hindsight_memory import (
    HindsightConfigError,
    HindsightMemoryError,
    get_hindsight_client,
    load_hindsight_config,
    recall_incidents,
    retain_incident,
)

SAMPLE_INCIDENT = (
    "Incident: Production API experienced high latency.\n"
    "Root cause: Database connection pool exhaustion.\n"
    "Resolution: Increased the connection pool and restarted the service.\n"
    "Outcome: API latency returned to normal."
)

SAMPLE_QUERY = "What caused production API high latency and how was it resolved?"


def main() -> int:
    print("1. Checking Hindsight environment configuration...")
    try:
        config = load_hindsight_config()
    except HindsightConfigError as exc:
        print(f"[ERROR] {exc}")
        print(
            "Please add your HINDSIGHT_API_KEY in the .env file and re-run this test."
        )
        return 1

    print(
        f"[OK] Configuration loaded (base_url={config.base_url}, bank_id={config.bank_id}, api_key=***set***)"
    )

    try:
        with get_hindsight_client(config) as client:
            print("\n2. Connecting and storing sample incident in Hindsight Cloud...")
            retain_response = retain_incident(
                SAMPLE_INCIDENT,
                context="incident-response-connection-test",
                tags=["incident", "production-api", "database"],
                client=client,
            )
            print(
                f"[OK] Retain response: success={retain_response.success}, "
                f"bank_id={retain_response.bank_id}, items_count={retain_response.items_count}"
            )

            print("\n3. Recalling stored incident with semantic query...")
            recall_response = recall_incidents(
                SAMPLE_QUERY,
                budget="mid",
                client=client,
            )

            results = recall_response.results or []
            print(f"[OK] Recall returned {len(results)} result(s).")
            for idx, item in enumerate(results, start=1):
                print(
                    f"  Result {idx}: id={item.id}, type={item.type}\n"
                    f"    text={item.text}"
                )

            if not results:
                print(
                    "[WARN] Recall returned 0 results. Memory indexing may still be in progress."
                )
                return 1

    except HindsightMemoryError as exc:
        print(f"[ERROR] Hindsight API operation failed: {exc}")
        print(
            "Check that HINDSIGHT_API_KEY is valid, HINDSIGHT_BASE_URL is reachable, "
            "and HINDSIGHT_BANK_ID ('incident-response-agent') exists."
        )
        return 1
    except Exception as exc:
        print(f"[ERROR] Unexpected failure: {exc}")
        return 1

    print("\nAll Hindsight Cloud checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
