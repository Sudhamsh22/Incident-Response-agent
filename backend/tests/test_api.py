import json
import pytest
from fastapi.testclient import TestClient
from backend import engine, store
from backend.main import app
from backend.models import Diagnosis
from backend.safety import redact


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DB_PATH", tmp_path / "test.db")
    monkeypatch.delenv("HINDSIGHT_API_URL", raising=False)
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    with TestClient(app) as test_client:
        yield test_client


def analyze(client, incident_id="INC-1041", memory=True):
    response = client.post(f"/api/incidents/{incident_id}/analyze", json={"memory_enabled": memory})
    assert response.status_code == 200, response.text
    return response.json()


def test_seed_and_memory_comparison(client):
    items = client.get("/api/incidents").json()
    assert len([i for i in items if i["fixes"]]) == 40
    assert len([i for i in items if i["status"] == "investigating"]) == 3
    result = analyze(client)
    assert result["retrieval"] == "local"
    assert result["memories"]
    assert "pool" in result["diagnosis"]["hypotheses"][0]["title"].lower()
    assert "Restart all" in result["diagnosis"]["avoid"][0]["fix"]
    recalled_ids = {m["id"] for m in result["memories"]}
    for part in [*result["diagnosis"]["hypotheses"], *result["diagnosis"]["recommendations"], *result["diagnosis"]["avoid"]]:
        assert set(part["incident_ids"]) <= recalled_ids
    baseline = analyze(client, memory=False)
    assert baseline["memories"] == []
    assert baseline["diagnosis"]["avoid"] == []
    assert baseline["diagnosis"]["hypotheses"][0]["confidence"] == "low"


def test_no_match_never_invents_evidence(client):
    item = client.post("/api/incidents", json={"title": "Unexplained cosmic event", "service": "cosmic", "logs": "Unique radiation telemetry beyond expected thresholds"}).json()
    result = analyze(client, item["id"])
    assert result["match_status"] == "no_match"
    assert result["memories"] == []
    assert not result["diagnosis"]["hypotheses"][0]["incident_ids"]


def test_successful_verdict_becomes_a_future_memory_and_is_idempotent(client):
    result = analyze(client)
    verdict = {"analysis_id": result["id"], "fix": "Use the transaction scope finalizer", "outcome": "worked", "root_cause": "Leaked database connection pool after timeouts", "notes": "Validated idle connections and payment recovery."}
    response = client.post("/api/incidents/INC-1041/verdict", json=verdict)
    assert response.status_code == 200
    assert response.json()["incident"]["status"] == "resolved"
    assert response.json()["retention"] == "local"
    assert client.post("/api/incidents/INC-1041/verdict", json=verdict).status_code == 409
    item = client.post("/api/incidents", json={"title": "Database pool timing out again", "service": "payments-api", "logs": "ERROR HikariPool connection timeout active=20 idle=0 waiting=105"}).json()
    related = analyze(client, item["id"])
    assert "INC-1041" in {m["id"] for m in related["memories"]}
    assert any("transaction scope finalizer" in r["title"].lower() for r in related["diagnosis"]["recommendations"])


def test_failed_verdict_keeps_incident_open_and_warns_future_alerts(client):
    result = analyze(client)
    verdict = {"analysis_id": result["id"], "fix": "Double the database pool capacity", "outcome": "failed", "root_cause": "Connection pool exhausted by a leak", "notes": "Still exhausted after 20 minutes."}
    response = client.post("/api/incidents/INC-1041/verdict", json=verdict)
    assert response.status_code == 200
    assert response.json()["incident"]["status"] == "investigating"
    item = client.post("/api/incidents", json={"title": "Database pool waiting", "service": "payments-api", "logs": "ERROR HikariPool connection timeout active=20 idle=0 waiting=105"}).json()
    related = analyze(client, item["id"])
    assert any("Double the database pool" in w["fix"] for w in related["diagnosis"]["avoid"])


def test_verdict_cannot_reference_another_incident(client):
    result = analyze(client)
    response = client.post("/api/incidents/INC-1042/verdict", json={"analysis_id": result["id"], "fix": "Renew certificate", "outcome": "worked", "root_cause": "Expired certificate"})
    assert response.status_code == 400


def test_redaction_happens_before_storage(client):
    item = client.post("/api/incidents", json={"title": "Secret redaction check", "service": "payments-api", "logs": "api_key=topsecret123 password=hunter22 Authorization: Bearer tokensecret\npostgres://admin:databasepass@localhost/db"}).json()
    stored = client.get(f"/api/incidents/{item['id']}").json()
    for secret in ["topsecret123", "hunter22", "tokensecret", "databasepass"]:
        assert secret not in json.dumps(stored)
    assert "[REDACTED]" in stored["logs"]
    assert "PRIVATE KEY" in redact("-----BEGIN RSA PRIVATE KEY-----\nabcdef\n-----END RSA PRIVATE KEY-----")
    assert "abcdef" not in redact("-----BEGIN RSA PRIVATE KEY-----\nabcdef\n-----END RSA PRIVATE KEY-----")


def test_citation_validator_rejects_unknown_incidents(client):
    result = analyze(client)
    diagnosis = Diagnosis.model_validate(result["diagnosis"])
    diagnosis.hypotheses[0].incident_ids = ["INC-DOES-NOT-EXIST"]
    with pytest.raises(ValueError, match="not returned by recall"):
        engine.validate_citations(diagnosis, result["memories"])


def test_validator_rejects_known_failed_recommendation(client):
    result = analyze(client)
    diagnosis = Diagnosis.model_validate(result["diagnosis"])
    diagnosis.recommendations[0].title = result["diagnosis"]["avoid"][0]["fix"]
    with pytest.raises(ValueError, match="known failed remedy"):
        engine.validate_citations(diagnosis, result["memories"])


def test_invalid_inputs_and_missing_incidents(client):
    assert client.post("/api/incidents", json={"title": "x", "service": "a", "logs": "bad"}).status_code == 422
    assert client.get("/api/incidents/INC-NOPE").status_code == 404
    assert client.post("/api/memory/retry").status_code == 400
    assert client.post("/api/incidents/INC-1041/analyze", json={"memory_enabled": True, "unwanted": "field"}).status_code == 422


def test_reflection_is_on_demand_and_service_filtered(client):
    result = client.post("/api/reflect", json={"service": "payments-api"}).json()
    assert result["provider"] == "local"
    assert len(result["patterns"]) == 4
    assert all(p["services"] == ["payments-api"] and p["count"] == 2 for p in result["patterns"])


def test_cloud_failure_is_visible_and_preserves_local_evidence(client, monkeypatch):
    monkeypatch.setenv("HINDSIGHT_API_URL", "https://example.invalid")
    def unavailable():
        raise ConnectionError("Cloud down")
    monkeypatch.setattr(engine, "hindsight_client", unavailable)
    result = analyze(client)
    assert result["retrieval"] == "local_fallback"
    assert result["warnings"]
    assert result["memories"]


def test_llm_failure_preserves_recalled_evidence(client, monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "fake-test-key")
    async def unavailable(*args, **kwargs):
        raise TimeoutError("Model unavailable")
    monkeypatch.setattr(engine, "groq_diagnosis", unavailable)
    result = analyze(client)
    assert result["provider"] == "local_fallback"
    assert result["memories"]
    assert any("Groq" in w for w in result["warnings"])


def test_previously_successful_remedy_can_be_relearned_as_unsafe(client):
    result = analyze(client)
    failed_fix = result["diagnosis"]["recommendations"][0]["title"]
    verdict = {"analysis_id": result["id"], "fix": failed_fix, "outcome": "failed", "root_cause": "A connection pool leak remains after timeout cleanup", "notes": "The earlier remedy did not resolve this instance."}
    assert client.post("/api/incidents/INC-1041/verdict", json=verdict).status_code == 200
    current = analyze(client)
    assert all(r["title"] != failed_fix for r in current["diagnosis"]["recommendations"])
    assert current["memories"][0]["relevance"] == "Current attempts"
    item = client.post("/api/incidents", json={"title": "Connection pool exhaustion returned", "service": "payments-api", "logs": "HikariPool connection timed out active=20 idle=0 waiting=95"}).json()
    related = analyze(client, item["id"])
    assert all(r["title"] != failed_fix for r in related["diagnosis"]["recommendations"])
    assert any(w["fix"] == failed_fix for w in related["diagnosis"]["avoid"])
    patterns = client.post("/api/reflect", json={"service": "payments-api"}).json()
    pool = next(p for p in patterns["patterns"] if p["family"] == "pool")
    assert failed_fix not in pool["safe_fix"]


def test_sdk_recall_hydrates_only_known_documents(client, monkeypatch):
    from types import SimpleNamespace
    monkeypatch.setenv("HINDSIGHT_API_URL", "https://example.invalid")
    class FakeCloud:
        def __enter__(self): return self
        def __exit__(self, *args): pass
        def recall(self, **kwargs):
            assert kwargs["bank_id"]
            return SimpleNamespace(results=[SimpleNamespace(document_id="INC-1001", metadata={}), SimpleNamespace(document_id="INC-UNKNOWN", metadata={})])
    monkeypatch.setattr(engine, "hindsight_client", FakeCloud)
    result = analyze(client)
    assert result["retrieval"] == "hindsight"
    assert [m["id"] for m in result["memories"]] == ["INC-1001"]


def test_cloud_empty_recall_does_not_silently_use_local_memory(client, monkeypatch):
    from types import SimpleNamespace
    monkeypatch.setenv("HINDSIGHT_API_URL", "https://example.invalid")
    class EmptyCloud:
        def __enter__(self): return self
        def __exit__(self, *args): pass
        def recall(self, **kwargs): return SimpleNamespace(results=[])
    monkeypatch.setattr(engine, "hindsight_client", EmptyCloud)
    result = analyze(client)
    assert result["retrieval"] == "hindsight"
    assert result["match_status"] == "no_match"
    assert result["memories"] == []


def test_model_retries_invalid_output_and_unknown_citation_then_uses_backup(client, monkeypatch):
    import asyncio
    import httpx
    monkeypatch.setenv("GROQ_API_KEY", "fake-test-key")
    monkeypatch.setenv("GROQ_MODEL", "primary-test-model")
    monkeypatch.setenv("GROQ_BACKUP_MODEL", "backup-test-model")
    alert = store.get_incident("INC-1041")
    memories = engine.local_recall(alert)
    valid = engine.local_diagnosis(alert, memories).model_dump()
    invalid_citation = json.loads(json.dumps(valid))
    invalid_citation["hypotheses"][0]["incident_ids"] = ["INC-FAKE"]
    replies = ["this is not JSON", json.dumps(invalid_citation), json.dumps(valid)]
    models = []
    def handler(request):
        models.append(json.loads(request.content)["model"])
        return httpx.Response(200, json={"choices": [{"message": {"content": replies[len(models) - 1]}}]})
    real_client = httpx.AsyncClient
    monkeypatch.setattr(engine.httpx, "AsyncClient", lambda: real_client(transport=httpx.MockTransport(handler)))
    diagnosis, model = asyncio.run(engine.groq_diagnosis(alert, memories, timeout=3))
    assert models == ["primary-test-model", "primary-test-model", "backup-test-model"]
    assert model == "backup-test-model"
    assert diagnosis.avoid


def test_failed_remedy_paraphrase_is_rejected(client):
    result = analyze(client)
    diagnosis = Diagnosis.model_validate(result["diagnosis"])
    diagnosis.recommendations[0].title = "Restart application pods"
    with pytest.raises(ValueError, match="known failed remedy"):
        engine.validate_citations(diagnosis, result["memories"])
