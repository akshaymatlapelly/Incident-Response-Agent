"""Live cloud integration tests against real Groq AI and Hindsight Cloud."""

from __future__ import annotations

import json
import pathlib
import unittest

from fastapi.testclient import TestClient

from backend.agent import analyze_incident, get_incident_history, resolve_incident
from backend.incident_analyzer import get_groq_client, load_groq_config
from backend.main import app


class TestLiveCloudIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)
        sample_path = (
            pathlib.Path(__file__).resolve().parent.parent
            / "sample_incidents"
            / "db_pool_exhaustion.json"
        )
        cls.sample_incident = json.loads(sample_path.read_text(encoding="utf-8"))

    def test_01_groq_connectivity_and_model_available(self) -> None:
        cfg = load_groq_config()
        groq_client = get_groq_client(cfg)
        models = groq_client.models.list()
        model_ids = {m.id for m in models.data}
        self.assertIn(cfg.model, model_ids)

    def test_02_health_endpoint_live(self) -> None:
        resp = self.client.get("/api/incidents/health")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["status"], "healthy")
        self.assertTrue(body["groq_configured"])
        self.assertTrue(body["hindsight_configured"])

    def test_03_hindsight_history_endpoint_live(self) -> None:
        resp = self.client.get(
            "/api/incidents/history",
            params={"query": "Production API high latency database connection pool"},
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertGreaterEqual(body["count"], 1)

    def test_04_analyze_with_historical_context_live(self) -> None:
        resp = self.client.post(
            "/api/incidents/analyze",
            json=self.sample_incident,
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["memory_status"], "ok")
        self.assertGreaterEqual(data["recalled_count"], 1)
        self.assertTrue(data["requires_human_approval"])
        self.assertFalse(data["retained_to_memory"])

        analysis = data["analysis"]
        self.assertIn(analysis["severity"], {"Critical", "High", "Medium", "Low"})
        self.assertIn(analysis["confidence_level"], {"High", "Medium", "Low"})
        self.assertTrue(len(analysis["supporting_evidence"]) >= 1)
        self.assertTrue(len(analysis["recommended_troubleshooting_steps"]) >= 1)

        # Verify Step G retention via /api/incidents/resolve
        resolve_resp = self.client.post(
            "/api/incidents/resolve",
            json={
                "incident_id": data["incident_id"],
                "incident_title": self.sample_incident["title"],
                "root_cause": "Database QueuePool exhausted under peak load",
                "actual_resolution": "Increased QueuePool size and restarted API pods",
                "outcome": "HTTP 504 errors stopped and API latency returned to normal",
                "lessons_learned": [
                    "Alert when DB connection pool utilization exceeds 80%"
                ],
            },
        )
        self.assertEqual(resolve_resp.status_code, 200)
        resolve_data = resolve_resp.json()
        self.assertTrue(resolve_data["retained"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
