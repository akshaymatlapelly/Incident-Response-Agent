"""Isolated unit tests using mocks (no external Groq or Hindsight Cloud calls)."""

from __future__ import annotations

import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from backend.agent import InvalidIncidentInputError, analyze_incident, resolve_incident
from backend.auth import AuthenticatedUser, get_current_user
from backend.incident_analyzer import (
    IncidentAnalysis,
    extract_error_signals,
    sanitize_logs,
)
from backend.main import app


def _sample_analysis() -> IncidentAnalysis:
    return IncidentAnalysis(
        incident_title="Production API High Latency",
        severity="High",
        error_category="Database Connection Pool Exhaustion",
        possible_root_cause=(
            "Confirmed: QueuePool limit reached in logs. "
            "Hypothesis: Spike in concurrent requests or slow queries."
        ),
        confirmed_facts=["QueuePool limit of size 20 overflow 10 reached"],
        hypotheses=["Long-running DB queries holding connections"],
        supporting_evidence=["ERROR db.pool: TimeoutError: QueuePool limit reached"],
        recommended_troubleshooting_steps=[
            "Inspect active database connections and slow query logs (read-only)."
        ],
        suggested_resolution=(
            "With engineer approval, increase pool size and restart the service."
        ),
        confidence_level="High",
        related_historical_incidents=[
            "Production API experienced high latency due to database connection pool exhaustion."
        ],
        lessons_learned=["Monitor connection pool saturation and add alerts."],
    )


class TestSanitizationAndExtraction(unittest.TestCase):
    def test_sanitize_logs_redacts_secrets(self) -> None:
        raw = (
            "Authorization: Bearer abc123secretToken\n"
            "HINDSIGHT_API_KEY=hsk_1234567890abcdef\n"
            "GROQ_API_KEY=gsk_1234567890abcdef\n"
            "db_password=supersecret\n"
            "ERROR db.pool: TimeoutError"
        )
        cleaned = sanitize_logs(raw)
        self.assertNotIn("abc123secretToken", cleaned)
        self.assertNotIn("hsk_1234567890abcdef", cleaned)
        self.assertNotIn("gsk_1234567890abcdef", cleaned)
        self.assertNotIn("supersecret", cleaned)
        self.assertIn("ERROR db.pool: TimeoutError", cleaned)

    def test_extract_error_signals(self) -> None:
        signals = extract_error_signals(
            "API Latency",
            "Endpoints timing out",
            "INFO startup complete\nERROR db.pool: TimeoutError\nCRITICAL gateway 504",
        )
        self.assertIn("ERROR db.pool: TimeoutError", signals)
        self.assertIn("CRITICAL gateway 504", signals)
        self.assertNotIn("INFO startup complete", signals)


class TestAgentWorkflowMocked(unittest.TestCase):
    def test_invalid_empty_inputs_raise(self) -> None:
        with self.assertRaises(InvalidIncidentInputError):
            analyze_incident(title="   ", description="desc", logs="ERROR 500")
        with self.assertRaises(InvalidIncidentInputError):
            analyze_incident(title="title", description="desc", logs="   ")

    @patch("backend.agent.retain_incident")
    @patch("backend.agent.analyze_with_groq")
    @patch("backend.agent.recall_incidents")
    def test_analyze_does_not_auto_retain(
        self,
        mock_recall: MagicMock,
        mock_groq: MagicMock,
        mock_retain: MagicMock,
    ) -> None:
        mock_recall.return_value = SimpleNamespace(
            results=[
                SimpleNamespace(
                    id="mem-1",
                    text="Past incident: DB pool exhaustion fixed by increasing pool.",
                    type="world",
                    context="incident-test",
                )
            ]
        )
        mock_groq.return_value = _sample_analysis()

        result = analyze_incident(
            title="API Latency",
            description="504 timeouts",
            logs="ERROR db.pool: TimeoutError",
        )

        self.assertEqual(result.memory_status, "ok")
        self.assertEqual(result.recalled_count, 1)
        self.assertTrue(result.requires_human_approval)
        self.assertFalse(result.retained_to_memory)
        mock_recall.assert_called_once()
        mock_groq.assert_called_once()
        mock_retain.assert_not_called()

    @patch("backend.agent.retain_incident")
    def test_resolve_retains_verified_incident(self, mock_retain: MagicMock) -> None:
        mock_retain.return_value = SimpleNamespace(
            success=True,
            bank_id="incident-response-agent",
            items_count=1,
        )

        res = resolve_incident(
            incident_id="inc-12345678",
            actual_resolution="Increased DB pool to 50 and restarted API",
            outcome="Latency returned to normal",
            lessons_learned=["Add pool usage alert at 80%"],
        )

        self.assertTrue(res.retained)
        self.assertEqual(res.incident_id, "inc-12345678")
        mock_retain.assert_called_once()


class TestFastAPIEndpointsMocked(unittest.TestCase):
    def setUp(self) -> None:
        app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
            user_id="test-user-1",
            email="test@example.com",
            full_name="Test Engineer",
            workspace_bank_id="ira-u-test-user-1",
        )
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def test_health_endpoint(self) -> None:
        resp = self.client.get("/api/incidents/health")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertIn("status", body)
        self.assertIn("groq_configured", body)
        self.assertIn("hindsight_configured", body)
        self.assertNotIn("api_key", body)

    def test_analyze_invalid_input_returns_422(self) -> None:
        resp = self.client.post(
            "/api/incidents/analyze",
            json={"title": "  ", "description": "desc", "logs": "ERROR 500"},
        )
        self.assertEqual(resp.status_code, 422)

    @patch("backend.main.record_analyzed_incident")
    @patch("backend.main.analyze_incident")
    def test_analyze_endpoint_success(
        self, mock_analyze: MagicMock, _mock_record: MagicMock
    ) -> None:
        from backend.agent import AnalyzeIncidentResult

        mock_analyze.return_value = AnalyzeIncidentResult(
            incident_id="inc-abcd1234",
            analysis=_sample_analysis(),
            memory_status="ok",
            recalled_count=1,
            recalled_memories=[],
            requires_human_approval=True,
            retained_to_memory=False,
        )

        resp = self.client.post(
            "/api/incidents/analyze",
            json={
                "title": "API Latency",
                "description": "504 errors",
                "logs": "ERROR db.pool: TimeoutError",
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["incident_id"], "inc-abcd1234")
        self.assertFalse(data["retained_to_memory"])

    @patch("backend.main.mark_incident_resolved")
    @patch("backend.main.resolve_incident")
    def test_resolve_endpoint_success(
        self, mock_resolve: MagicMock, _mock_mark: MagicMock
    ) -> None:
        from backend.agent import ResolveIncidentResult

        mock_resolve.return_value = ResolveIncidentResult(
            incident_id="inc-abcd1234",
            retained=True,
            bank_id="incident-response-agent",
            items_count=1,
            message="Verified incident resolution saved to Hindsight memory.",
        )

        resp = self.client.post(
            "/api/incidents/resolve",
            json={
                "incident_id": "inc-abcd1234",
                "actual_resolution": "Increased DB pool size",
                "outcome": "Latency normalized",
            },
        )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json()["retained"])

    @patch("backend.main.get_incident_history")
    def test_history_endpoint_success(self, mock_history: MagicMock) -> None:
        from backend.agent import HistoricalIncidentItem

        mock_history.return_value = [
            HistoricalIncidentItem(
                id="mem-1",
                text="DB pool exhaustion resolved",
                type="world",
            )
        ]

        resp = self.client.get("/api/incidents/history?query=database")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["count"], 1)
        self.assertEqual(data["items"][0]["id"], "mem-1")


if __name__ == "__main__":
    unittest.main(verbosity=2)
