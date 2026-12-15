"""Export pre-computed PayPulse ML service outputs for static Vercel fallback."""

import json
from pathlib import Path
from fastapi.testclient import TestClient

from app.main import app


def main() -> None:
    out_path = Path(__file__).resolve().parent.parent / "frontend" / "public" / "paypulse-snapshot.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)

    with TestClient(app) as client:
        gateway_health = client.get("/gateway/health").json()
        models_status = client.get("/models/status").json()
        models_metrics = client.get("/models/metrics").json()
        analytics_overview = client.get("/analytics/overview").json()
        incidents = client.get("/incidents").json()

        sample_predictions = {}
        sample_anomalies = {}
        sample_forecasts = {}

        for gw in gateway_health.get("gateways", []):
            gid = gw["gateway_id"]
            fail_r = gw["rolling_failure_rate"]
            succ_r = gw["rolling_success_rate"]
            avg_l = gw["avg_latency_ms"]
            p95_l = gw["p95_latency_ms"]

            pred_resp = client.post(
                "/predict/failure",
                json={
                    "gateway_id": gid,
                    "amount": 1500.0,
                    "volume_per_min": 210.0,
                    "rolling_success_rate": succ_r,
                    "rolling_failure_rate": fail_r,
                    "timeout_rate": round(fail_r * 0.45, 4),
                    "http_5xx_rate": round(fail_r * 0.40, 4),
                    "avg_latency_ms": avg_l,
                    "p95_latency_ms": p95_l,
                    "p99_latency_ms": round(p95_l * 1.35, 1),
                    "hour_of_day": 19,
                    "historical_gateway_score": round(gw["health_score"] / 100.0, 3),
                    "retry_frequency": round(fail_r * 0.55, 4),
                    "traffic_load_ratio": 1.15,
                    "model_name": "calibrated_hist_gb",
                },
            )
            if pred_resp.status_code == 200:
                sample_predictions[gid] = pred_resp.json()

            anom_resp = client.post(
                "/detect/anomaly",
                json={
                    "gateway_id": gid,
                    "rolling_failure_rate": fail_r,
                    "timeout_rate": round(fail_r * 0.45, 4),
                    "http_5xx_rate": round(fail_r * 0.40, 4),
                    "avg_latency_ms": avg_l,
                    "p95_latency_ms": p95_l,
                    "volume_per_min": 210.0,
                    "retry_frequency": round(fail_r * 0.55, 4),
                },
            )
            if anom_resp.status_code == 200:
                sample_anomalies[gid] = anom_resp.json()

            fc_resp = client.post(
                "/forecast/latency",
                json={
                    "gateway_id": gid,
                    "recent_latencies_ms": [
                        round(avg_l * 0.85, 1),
                        round(avg_l * 0.90, 1),
                        round(avg_l * 0.94, 1),
                        round(avg_l * 0.97, 1),
                        round(avg_l * 1.00, 1),
                        round(avg_l * 1.04, 1),
                    ],
                    "volume_per_min": 210.0,
                    "traffic_load_ratio": 1.15,
                    "horizon_steps": 4,
                },
            )
            if fc_resp.status_code == 200:
                sample_forecasts[gid] = fc_resp.json()

        candidates = []
        for gw in gateway_health.get("gateways", []):
            gid = gw["gateway_id"]
            fail_r = gw["rolling_failure_rate"]
            candidates.append(
                {
                    "gateway_id": gid,
                    "name": gw["name"],
                    "status": "DEGRADED" if fail_r > 0.12 else "HEALTHY",
                    "circuit_state": "HALF_OPEN" if fail_r > 0.12 else "CLOSED",
                    "rolling_success_rate": gw["rolling_success_rate"],
                    "rolling_failure_rate": fail_r,
                    "timeout_rate": round(fail_r * 0.45, 4),
                    "http_5xx_rate": round(fail_r * 0.40, 4),
                    "avg_latency_ms": gw["avg_latency_ms"],
                    "p95_latency_ms": gw["p95_latency_ms"],
                    "p99_latency_ms": round(gw["p95_latency_ms"] * 1.35, 1),
                    "fee_bps": gw["fee_bps"],
                }
            )

        sample_routing = client.post(
            "/routing/recommend",
            json={
                "amount": 1500.0,
                "method": "UPI",
                "hour_of_day": 19,
                "candidates": candidates,
            },
        ).json()

        sample_incident_analysis = client.post(
            "/incidents/analyze",
            json={
                "gateway_id": "payu",
                "title": "PayU UPI latency & 5xx spike",
                "severity": "CRITICAL",
                "metrics": {
                    "rolling_failure_rate": 0.25,
                    "avg_latency_ms": 780,
                    "timeout_rate": 0.11,
                    "http_5xx_rate": 0.09,
                    "anomaly_score": 0.85,
                },
                "preferred_provider": "deterministic",
            },
        ).json()

    snapshot = {
        "mode": "precomputed_ml_snapshot",
        "note": "Pre-computed from PayPulse FastAPI ML service (synthetic telemetry) for static Vercel preview when local Express/FastAPI backends are not running.",
        "gateway_health": gateway_health,
        "models_status": models_status,
        "models_metrics": models_metrics,
        "analytics_overview": analytics_overview,
        "incidents": incidents,
        "sample_predictions": sample_predictions,
        "sample_anomalies": sample_anomalies,
        "sample_forecasts": sample_forecasts,
        "sample_routing": sample_routing,
        "sample_incident_analysis": sample_incident_analysis,
    }

    out_path.write_text(json.dumps(snapshot, indent=2), encoding="utf-8")
    print(f"Exported snapshot to {out_path} ({out_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
