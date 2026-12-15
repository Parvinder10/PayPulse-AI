"""PayPulse AI FastAPI ML & Intelligence Service."""

import os
import time
from collections import defaultdict
from typing import Any, Dict, List, Optional

import numpy as np
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from app.anomaly_detector import detect_gateway_anomaly, load_or_train_anomaly_detector
from app.bandit_router import BANDIT_POLICY, _context_vector, recommend_gateway
from app.data_pipeline import GATEWAY_CATALOG, features_from_dict, load_or_generate_dataset
from app.failure_model import load_or_train_failure_models
from app.incident_copilot import INCIDENT_HISTORY, analyze_incident
from app.latency_forecaster import forecast_gateway_latency, load_or_train_latency_forecaster
from app.mlops_monitor import get_models_status, log_outcome, log_prediction
from app.schemas import (
    AnomalyDetectRequest,
    AnomalyDetectResponse,
    FailurePredictionRequest,
    FailurePredictionResponse,
    IncidentAnalyzeRequest,
    IncidentAnalyzeResponse,
    LatencyForecastRequest,
    LatencyForecastResponse,
    OutcomeFeedbackRequest,
    RoutingRecommendRequest,
    RoutingRecommendResponse,
)
from app.shap_explainer import explain_failure_prediction

app = FastAPI(
    title="PayPulse AI ML Service",
    version="1.0.0",
    description="Payment failure prediction, anomaly detection, latency forecasting, LinUCB routing, SHAP, and Incident Copilot.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# Simple sliding-window rate limiter per client IP
_REQ_TIMES: Dict[str, List[float]] = defaultdict(list)
RATE_LIMIT_PER_MIN = int(os.getenv("PAYPULSE_ML_RATE_LIMIT_PER_MIN", "240"))


def _verify_auth_and_rate(
    request: Request,
    x_api_key: Optional[str] = Header(default=None),
) -> None:
    expected = os.getenv("PAYPULSE_ML_API_KEY", "")
    if expected and x_api_key != expected:
        raise HTTPException(status_code=401, detail="Invalid or missing X-API-Key.")
    ip = request.client.host if request.client else "local"
    now = time.time()
    recent = [t for t in _REQ_TIMES[ip] if now - t < 60.0]
    if len(recent) >= RATE_LIMIT_PER_MIN:
        raise HTTPException(status_code=429, detail="Rate limit exceeded.")
    recent.append(now)
    _REQ_TIMES[ip] = recent


@app.on_event("startup")
def _warmup_models() -> None:
    load_or_generate_dataset()
    load_or_train_failure_models()
    load_or_train_anomaly_detector()
    load_or_train_latency_forecaster()


@app.get("/health")
def health() -> Dict[str, Any]:
    return {"status": "ok", "service": "paypulse-ml-service"}


@app.post("/predict/failure", response_model=FailurePredictionResponse, dependencies=[Depends(_verify_auth_and_rate)])
def predict_failure(req: FailurePredictionRequest) -> FailurePredictionResponse:
    t0 = time.perf_counter()
    bundle, _ = load_or_train_failure_models()
    req_dict = req.model_dump()
    x_row = np.array([features_from_dict(req_dict)], dtype=float)
    clf = bundle["models"][req.model_name]
    prob = round(float(clf.predict_proba(x_row)[0, 1]), 4)

    # Short-term degradation blends model failure prob with rolling error & latency pressure
    deg_prob = round(float(np.clip(0.65 * prob + 0.35 * min(1.0, req.rolling_failure_rate * 2.5 + req.timeout_rate * 2.0), 0.0, 1.0)), 4)
    risk_score = round(prob * 100.0, 1)
    if prob >= 0.60:
        level = "CRITICAL"
    elif prob >= 0.35:
        level = "HIGH"
    elif prob >= 0.15:
        level = "MODERATE"
    else:
        level = "LOW"

    contribs, base_val, explanation = explain_failure_prediction(bundle, req.model_name, x_row, top_k=5)
    inf_ms = round((time.perf_counter() - t0) * 1000.0, 3)

    log_prediction(
        gateway_id=req.gateway_id,
        fail_prob=prob,
        latency_ms=inf_ms,
        model_used=req.model_name,
        features={k: float(v) for k, v in req_dict.items() if isinstance(v, (int, float))},
    )

    return FailurePredictionResponse(
        gateway_id=req.gateway_id,
        failure_probability=prob,
        degradation_probability=deg_prob,
        short_term_risk_score=risk_score,
        risk_level=level,  # type: ignore[arg-type]
        model_used=req.model_name,
        model_version=bundle["model_version"],
        is_calibrated=(req.model_name != "logistic_regression"),
        inference_latency_ms=inf_ms,
        top_contributions=contribs,
        shap_base_value=base_val,
        explanation=explanation,
    )


@app.post("/detect/anomaly", response_model=AnomalyDetectResponse, dependencies=[Depends(_verify_auth_and_rate)])
def detect_anomaly(req: AnomalyDetectRequest) -> AnomalyDetectResponse:
    return detect_gateway_anomaly(req)


@app.post("/forecast/latency", response_model=LatencyForecastResponse, dependencies=[Depends(_verify_auth_and_rate)])
def forecast_latency(req: LatencyForecastRequest) -> LatencyForecastResponse:
    return forecast_gateway_latency(req)


@app.post("/routing/recommend", response_model=RoutingRecommendResponse, dependencies=[Depends(_verify_auth_and_rate)])
def routing_recommend(req: RoutingRecommendRequest) -> RoutingRecommendResponse:
    return recommend_gateway(req)


@app.get("/gateway/health")
def gateway_health() -> Dict[str, Any]:
    df = load_or_generate_dataset()
    out: List[Dict[str, Any]] = []
    for gw, meta in GATEWAY_CATALOG.items():
        sub = df[df["gateway_id"] == gw].tail(40)
        fail_r = float(sub["label_failed"].mean())
        avg_l = float(sub["avg_latency_ms"].mean())
        p95_l = float(sub["p95_latency_ms"].mean())
        out.append(
            {
                "gateway_id": gw,
                "name": meta["name"],
                "fee_bps": meta["fee_bps"],
                "rolling_success_rate": round(1.0 - fail_r, 4),
                "rolling_failure_rate": round(fail_r, 4),
                "avg_latency_ms": round(avg_l, 1),
                "p95_latency_ms": round(p95_l, 1),
                "health_score": round(max(0.0, 100.0 - fail_r * 300.0 - max(0.0, avg_l - 180.0) * 0.05), 1),
                "dataset_source": "synthetic_payment_telemetry",
            }
        )
    return {"gateways": out}


@app.get("/models/status")
def models_status() -> Dict[str, Any]:
    return get_models_status()


@app.get("/models/metrics")
def models_metrics() -> Dict[str, Any]:
    _, fail_report = load_or_train_failure_models()
    _, lat_report = load_or_train_latency_forecaster()
    return {"failure_prediction": fail_report, "latency_forecasting": lat_report}


@app.get("/incidents")
def list_incidents() -> Dict[str, Any]:
    return {"incidents": INCIDENT_HISTORY}


@app.post("/incidents/analyze", response_model=IncidentAnalyzeResponse, dependencies=[Depends(_verify_auth_and_rate)])
def incidents_analyze(req: IncidentAnalyzeRequest) -> IncidentAnalyzeResponse:
    return analyze_incident(req)


@app.get("/analytics/overview")
def analytics_overview() -> Dict[str, Any]:
    df = load_or_generate_dataset()
    return {
        "is_synthetic": True,
        "total_events": int(len(df)),
        "overall_success_rate": round(float(1.0 - df["label_failed"].mean()) * 100.0, 2),
        "overall_failure_rate": round(float(df["label_failed"].mean()) * 100.0, 2),
        "avg_latency_ms": round(float(df["avg_latency_ms"].mean()), 1),
        "p95_latency_ms": round(float(df["p95_latency_ms"].quantile(0.95)), 1),
        "bandit_updates": BANDIT_POLICY.total_updates,
        "incidents_analyzed": len(INCIDENT_HISTORY),
    }


@app.post("/mlops/log-outcome", dependencies=[Depends(_verify_auth_and_rate)])
def mlops_log_outcome(req: OutcomeFeedbackRequest) -> Dict[str, Any]:
    rec = log_outcome(req.gateway_id, req.predicted_failure_prob, req.actual_failed, req.latency_ms, req.features)
    if req.bandit_reward is not None:
        ctx = _context_vector(
            type("Cand", (), {"avg_latency_ms": req.latency_ms, "fee_bps": 195.0})(),  # type: ignore[arg-type]
            amount=500.0,
            fail_prob=req.predicted_failure_prob,
        )
        BANDIT_POLICY.update(req.gateway_id, ctx, req.bandit_reward)
    return {"logged": True, "record": rec}
