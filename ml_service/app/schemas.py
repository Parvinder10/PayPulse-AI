"""Typed Pydantic schemas for PayPulse AI ML Service."""

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class FailurePredictionRequest(BaseModel):
    gateway_id: str = "razorpay"
    amount: float = Field(..., gt=0)
    volume_per_min: float = Field(120.0, ge=0)
    rolling_success_rate: float = Field(0.97, ge=0.0, le=1.0)
    rolling_failure_rate: float = Field(0.03, ge=0.0, le=1.0)
    timeout_rate: float = Field(0.01, ge=0.0, le=1.0)
    http_5xx_rate: float = Field(0.01, ge=0.0, le=1.0)
    avg_latency_ms: float = Field(180.0, ge=0.0)
    p95_latency_ms: float = Field(340.0, ge=0.0)
    p99_latency_ms: float = Field(520.0, ge=0.0)
    hour_of_day: int = Field(14, ge=0, le=23)
    historical_gateway_score: float = Field(0.96, ge=0.0, le=1.0)
    retry_frequency: float = Field(0.02, ge=0.0, le=1.0)
    traffic_load_ratio: float = Field(0.55, ge=0.0, le=3.0)
    model_name: Literal["calibrated_hist_gb", "calibrated_random_forest", "logistic_regression"] = "calibrated_hist_gb"


class ShapContribution(BaseModel):
    feature: str
    value: float
    shap_value: float
    direction: Literal["increases_risk", "decreases_risk", "neutral"]


class FailurePredictionResponse(BaseModel):
    gateway_id: str
    failure_probability: float
    degradation_probability: float
    short_term_risk_score: float
    risk_level: Literal["LOW", "MODERATE", "HIGH", "CRITICAL"]
    model_used: str
    model_version: str
    is_calibrated: bool
    is_synthetic_model: bool = True
    inference_latency_ms: float
    top_contributions: List[ShapContribution] = Field(default_factory=list)
    shap_base_value: Optional[float] = None
    explanation: str
    causation_disclaimer: str = (
        "Feature attributions reflect statistical association with simulated historical outcomes, not proven causation."
    )


class AnomalyDetectRequest(BaseModel):
    gateway_id: str
    rolling_failure_rate: float = Field(..., ge=0.0, le=1.0)
    timeout_rate: float = Field(..., ge=0.0, le=1.0)
    http_5xx_rate: float = Field(0.01, ge=0.0, le=1.0)
    avg_latency_ms: float = Field(..., ge=0.0)
    p95_latency_ms: float = Field(..., ge=0.0)
    volume_per_min: float = Field(..., ge=0.0)
    retry_frequency: float = Field(0.02, ge=0.0, le=1.0)


class AnomalyDetectResponse(BaseModel):
    gateway_id: str
    is_anomaly: bool
    anomaly_score: float
    statistical_z_max: float
    severity: Literal["NORMAL", "ELEVATED", "CRITICAL"]
    timestamp_utc: str
    contributing_metrics: List[Dict[str, Any]] = Field(default_factory=list)


class LatencyForecastRequest(BaseModel):
    gateway_id: str
    recent_latencies_ms: List[float] = Field(..., min_length=3, max_length=60)
    volume_per_min: float = Field(120.0, ge=0.0)
    traffic_load_ratio: float = Field(0.6, ge=0.0, le=3.0)
    horizon_steps: int = Field(3, ge=1, le=6)


class LatencyForecastResponse(BaseModel):
    gateway_id: str
    current_latency_ms: float
    predicted_latencies_ms: List[float]
    baseline_ewma_ms: List[float]
    deterioration_detected: bool
    expected_delta_ms: float
    model_used: str
    model_mae_ms: float
    model_rmse_ms: float


class GatewayCandidateInput(BaseModel):
    gateway_id: str
    name: str
    status: Literal["HEALTHY", "DEGRADED", "DOWN"] = "HEALTHY"
    circuit_state: Literal["CLOSED", "HALF_OPEN", "OPEN"] = "CLOSED"
    rolling_success_rate: float = Field(0.97, ge=0.0, le=1.0)
    rolling_failure_rate: float = Field(0.03, ge=0.0, le=1.0)
    timeout_rate: float = Field(0.01, ge=0.0, le=1.0)
    http_5xx_rate: float = Field(0.01, ge=0.0, le=1.0)
    avg_latency_ms: float = Field(180.0, ge=0.0)
    p95_latency_ms: float = Field(340.0, ge=0.0)
    p99_latency_ms: float = Field(520.0, ge=0.0)
    fee_bps: float = Field(195.0, ge=0.0)
    volume_per_min: float = Field(120.0, ge=0.0)
    historical_gateway_score: float = Field(0.96, ge=0.0, le=1.0)
    retry_frequency: float = Field(0.02, ge=0.0, le=1.0)
    traffic_load_ratio: float = Field(0.55, ge=0.0, le=3.0)


class RoutingRecommendRequest(BaseModel):
    amount: float = Field(..., gt=0)
    method: Literal["UPI", "CARD", "WALLET"] = "UPI"
    hour_of_day: int = Field(14, ge=0, le=23)
    candidates: List[GatewayCandidateInput] = Field(..., min_length=1)
    explore: bool = True


class RejectedAlternative(BaseModel):
    gateway_id: str
    reason: str
    failure_probability: float
    anomaly_severity: str
    expected_latency_ms: float
    estimated_cost: float


class RoutingRecommendResponse(BaseModel):
    selected_gateway_id: str
    selected_gateway_name: str
    policy_used: Literal["contextual_bandit_with_safety", "deterministic_safety_fallback"]
    decision_explanation: str
    predicted_risk: float
    expected_latency_ms: float
    estimated_processing_cost: float
    bandit_ucb_score: float
    decision_timestamp_utc: str
    rejected_alternatives: List[RejectedAlternative] = Field(default_factory=list)


class IncidentAnalyzeRequest(BaseModel):
    incident_id: Optional[str] = None
    gateway_id: str
    title: str
    severity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"] = "HIGH"
    metrics: Dict[str, Any] = Field(default_factory=dict)
    audit_events: List[Dict[str, Any]] = Field(default_factory=list)
    question: Optional[str] = None
    preferred_provider: Optional[Literal["auto", "openai", "anthropic", "ollama", "deterministic"]] = "auto"


class IncidentAnalyzeResponse(BaseModel):
    incident_id: str
    gateway_id: str
    provider_used: str
    model_id: str
    summary: str
    root_cause_hypotheses: List[str]
    failure_pattern: str
    recovery_recommendations: List[str]
    timeline: List[Dict[str, str]]
    evidence_citations: List[str]
    uncertainty_note: Optional[str] = None
    autonomous_execution_allowed: bool = False


class OutcomeFeedbackRequest(BaseModel):
    gateway_id: str
    predicted_failure_prob: float = Field(..., ge=0.0, le=1.0)
    actual_failed: bool
    latency_ms: float = Field(..., ge=0.0)
    features: Optional[Dict[str, float]] = None
    bandit_reward: Optional[float] = None
