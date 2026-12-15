"""Comprehensive tests for PayPulse AI FastAPI ML Service."""

import pytest
from fastapi.testclient import TestClient

from app.data_pipeline import FEATURE_COLUMNS, assert_no_leakage
from app.incident_copilot import _redact_sensitive
from app.main import app


def test_leakage_guard_and_pan_redaction():
    assert_no_leakage(FEATURE_COLUMNS)
    with pytest.raises(ValueError, match="leakage"):
        assert_no_leakage([*FEATURE_COLUMNS, "actual_failed_label"])

    masked = _redact_sensitive("Card 4111-1111-1111-1234 cvv=999 api_key=sk-testsecret123456")
    assert "4111" not in masked
    assert "999" not in masked
    assert "sk-testsecret123456" not in masked
    assert "[REDACTED_PAN]" in masked


def test_all_ml_endpoints_end_to_end():
    with TestClient(app) as client:
        h = client.get("/health")
        assert h.status_code == 200
        assert h.json()["status"] == "ok"

        # 1. Failure Prediction + SHAP
        pred = client.post(
            "/predict/failure",
            json={
                "gateway_id": "payu",
                "amount": 2500.0,
                "volume_per_min": 280.0,
                "rolling_success_rate": 0.55,
                "rolling_failure_rate": 0.45,
                "timeout_rate": 0.20,
                "http_5xx_rate": 0.18,
                "avg_latency_ms": 920.0,
                "p95_latency_ms": 1650.0,
                "p99_latency_ms": 2300.0,
                "hour_of_day": 20,
                "historical_gateway_score": 0.45,
                "retry_frequency": 0.28,
                "traffic_load_ratio": 1.65,
                "model_name": "calibrated_hist_gb",
            },
        )
        assert pred.status_code == 200
        pj = pred.json()
        assert pj["failure_probability"] > 0.20
        assert pj["risk_level"] in ("MODERATE", "HIGH", "CRITICAL")
        assert len(pj["top_contributions"]) == 5
        assert pj["is_synthetic_model"] is True

        # 2. Anomaly Detection
        anom = client.post(
            "/detect/anomaly",
            json={
                "gateway_id": "payu",
                "rolling_failure_rate": 0.25,
                "timeout_rate": 0.12,
                "http_5xx_rate": 0.10,
                "avg_latency_ms": 780.0,
                "p95_latency_ms": 1400.0,
                "volume_per_min": 310.0,
                "retry_frequency": 0.15,
            },
        )
        assert anom.status_code == 200
        assert anom.json()["is_anomaly"] is True
        assert anom.json()["severity"] in ("ELEVATED", "CRITICAL")

        # 3. Latency Forecasting
        fc = client.post(
            "/forecast/latency",
            json={
                "gateway_id": "razorpay",
                "recent_latencies_ms": [150.0, 165.0, 190.0, 220.0, 260.0, 310.0],
                "volume_per_min": 210.0,
                "traffic_load_ratio": 1.1,
                "horizon_steps": 3,
            },
        )
        assert fc.status_code == 200
        assert len(fc.json()["predicted_latencies_ms"]) == 3
        assert fc.json()["model_mae_ms"] > 0

        # 4. Intelligent Routing with Safety Guardrails (must reject DOWN/degraded payu)
        rt = client.post(
            "/routing/recommend",
            json={
                "amount": 1500.0,
                "method": "UPI",
                "hour_of_day": 19,
                "candidates": [
                    {
                        "gateway_id": "payu",
                        "name": "PayU India",
                        "status": "DOWN",
                        "circuit_state": "OPEN",
                        "rolling_success_rate": 0.70,
                        "rolling_failure_rate": 0.30,
                        "timeout_rate": 0.15,
                        "http_5xx_rate": 0.12,
                        "avg_latency_ms": 900.0,
                        "p95_latency_ms": 1700.0,
                        "p99_latency_ms": 2300.0,
                        "fee_bps": 175.0,
                    },
                    {
                        "gateway_id": "razorpay",
                        "name": "Razorpay Primary",
                        "status": "HEALTHY",
                        "circuit_state": "CLOSED",
                        "rolling_success_rate": 0.985,
                        "rolling_failure_rate": 0.015,
                        "timeout_rate": 0.005,
                        "http_5xx_rate": 0.004,
                        "avg_latency_ms": 145.0,
                        "p95_latency_ms": 240.0,
                        "p99_latency_ms": 380.0,
                        "fee_bps": 195.0,
                    },
                ],
            },
        )
        assert rt.status_code == 200
        rj = rt.json()
        assert rj["selected_gateway_id"] == "razorpay"
        assert any(alt["gateway_id"] == "payu" for alt in rj["rejected_alternatives"])

        # 5. Incident Copilot + MLOps + Health + Analytics
        inc = client.post(
            "/incidents/analyze",
            json={
                "gateway_id": "payu",
                "title": "PayU UPI latency & 5xx spike",
                "severity": "CRITICAL",
                "metrics": {"rolling_failure_rate": 0.25, "avg_latency_ms": 780, "timeout_rate": 0.11, "http_5xx_rate": 0.09, "anomaly_score": 0.85},
                "preferred_provider": "deterministic",
            },
        )
        assert inc.status_code == 200
        assert inc.json()["autonomous_execution_allowed"] is False
        assert len(inc.json()["evidence_citations"]) >= 3

        assert client.get("/incidents").status_code == 200
        assert client.get("/gateway/health").status_code == 200
        assert client.get("/models/status").status_code == 200
        m_res = client.get("/models/metrics")
        assert m_res.status_code == 200
        assert "calibrated_hist_gb" in m_res.json()["failure_prediction"]["test_metrics"]
        assert client.get("/analytics/overview").status_code == 200
