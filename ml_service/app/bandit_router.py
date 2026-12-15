"""Contextual Multi-Armed Bandit (LinUCB) Gateway Router with Hard Safety Guardrails."""

from datetime import datetime, timezone
from typing import Dict, List

import numpy as np

from app.anomaly_detector import detect_gateway_anomaly
from app.data_pipeline import features_from_dict
from app.failure_model import load_or_train_failure_models
from app.schemas import (
    AnomalyDetectRequest,
    GatewayCandidateInput,
    RejectedAlternative,
    RoutingRecommendRequest,
    RoutingRecommendResponse,
)


class LinUCBPolicy:
    """Disjoint LinUCB contextual bandit over gateway arms with deterministic safety bounds."""

    def __init__(self, d: int = 5, alpha: float = 0.25) -> None:
        self.d = d
        self.alpha = alpha
        self.A: Dict[str, np.ndarray] = {}
        self.b: Dict[str, np.ndarray] = {}
        self.total_updates = 0

    def _ensure_arm(self, arm: str) -> None:
        if arm not in self.A:
            self.A[arm] = np.identity(self.d)
            self.b[arm] = np.zeros((self.d, 1))

    def score_arm(self, arm: str, ctx: np.ndarray, explore: bool = True) -> float:
        self._ensure_arm(arm)
        A_inv = np.linalg.inv(self.A[arm])
        theta = A_inv @ self.b[arm]
        x = ctx.reshape(-1, 1)
        exploit = float((theta.T @ x)[0, 0])
        bonus = self.alpha * float(np.sqrt((x.T @ A_inv @ x)[0, 0])) if explore else 0.0
        return exploit + bonus

    def update(self, arm: str, ctx: np.ndarray, reward: float) -> None:
        self._ensure_arm(arm)
        x = ctx.reshape(-1, 1)
        self.A[arm] += x @ x.T
        self.b[arm] += reward * x
        self.total_updates += 1


BANDIT_POLICY = LinUCBPolicy(d=5, alpha=0.20)


def _context_vector(cand: GatewayCandidateInput, amount: float, fail_prob: float) -> np.ndarray:
    return np.array(
        [
            1.0,
            1.0 - fail_prob,
            max(0.0, 1.0 - cand.avg_latency_ms / 1000.0),
            max(0.0, 1.0 - cand.fee_bps / 350.0),
            min(1.0, np.log1p(amount) / 10.0),
        ],
        dtype=float,
    )


def recommend_gateway(req: RoutingRecommendRequest) -> RoutingRecommendResponse:
    bundle, _ = load_or_train_failure_models()
    clf = bundle["models"]["calibrated_hist_gb"]

    scored: List[Dict[str, object]] = []
    rejected: List[RejectedAlternative] = []

    for cand in req.candidates:
        feat_dict = {
            "gateway_id": cand.gateway_id,
            "amount": req.amount,
            "volume_per_min": cand.volume_per_min,
            "rolling_success_rate": cand.rolling_success_rate,
            "rolling_failure_rate": cand.rolling_failure_rate,
            "timeout_rate": cand.timeout_rate,
            "http_5xx_rate": cand.http_5xx_rate,
            "avg_latency_ms": cand.avg_latency_ms,
            "p95_latency_ms": cand.p95_latency_ms,
            "p99_latency_ms": cand.p99_latency_ms,
            "hour_of_day": req.hour_of_day,
            "historical_gateway_score": cand.historical_gateway_score,
            "retry_frequency": cand.retry_frequency,
            "traffic_load_ratio": cand.traffic_load_ratio,
        }
        x_fail = np.array([features_from_dict(feat_dict)], dtype=float)
        fail_prob = round(float(clf.predict_proba(x_fail)[0, 1]), 4)

        anom = detect_gateway_anomaly(
            AnomalyDetectRequest(
                gateway_id=cand.gateway_id,
                rolling_failure_rate=cand.rolling_failure_rate,
                timeout_rate=cand.timeout_rate,
                http_5xx_rate=cand.http_5xx_rate,
                avg_latency_ms=cand.avg_latency_ms,
                p95_latency_ms=cand.p95_latency_ms,
                volume_per_min=cand.volume_per_min,
                retry_frequency=cand.retry_frequency,
            )
        )
        est_cost = round(req.amount * (cand.fee_bps / 10000.0), 2)

        # Hard safety guardrails: NEVER route to DOWN, OPEN circuit, or high-risk gateways
        unsafe_reason = None
        if cand.status == "DOWN":
            unsafe_reason = "Gateway status is DOWN"
        elif cand.circuit_state == "OPEN":
            unsafe_reason = "Circuit breaker is OPEN"
        elif fail_prob >= 0.45:
            unsafe_reason = f"Predicted failure risk {fail_prob:.2%} exceeds 45% safety ceiling"
        elif anom.severity == "CRITICAL":
            unsafe_reason = f"Critical anomaly detected (score {anom.anomaly_score:.2f})"

        ctx = _context_vector(cand, req.amount, fail_prob)
        ucb = BANDIT_POLICY.score_arm(cand.gateway_id, ctx, explore=req.explore)
        # Deterministic utility combines reliability, latency, and fee cost
        det_utility = (1.0 - fail_prob) * 0.65 + max(0.0, 1.0 - cand.avg_latency_ms / 1500.0) * 0.20 + max(0.0, 1.0 - cand.fee_bps / 400.0) * 0.15
        combined_score = round(0.55 * det_utility + 0.45 * min(1.5, max(0.0, ucb)), 4)

        entry = {
            "cand": cand,
            "fail_prob": fail_prob,
            "anom": anom,
            "est_cost": est_cost,
            "score": combined_score,
            "det_utility": round(det_utility, 4),
            "unsafe_reason": unsafe_reason,
        }
        if unsafe_reason:
            rejected.append(
                RejectedAlternative(
                    gateway_id=cand.gateway_id,
                    reason=unsafe_reason,
                    failure_probability=fail_prob,
                    anomaly_severity=anom.severity,
                    expected_latency_ms=cand.avg_latency_ms,
                    estimated_cost=est_cost,
                )
            )
        else:
            scored.append(entry)

    if scored:
        scored.sort(key=lambda s: float(s["score"]), reverse=True)
        chosen = scored[0]
        for alt in scored[1:]:
            c: GatewayCandidateInput = alt["cand"]  # type: ignore[assignment]
            rejected.append(
                RejectedAlternative(
                    gateway_id=c.gateway_id,
                    reason=f"Lower composite score ({alt['score']} vs {chosen['score']})",
                    failure_probability=float(alt["fail_prob"]),
                    anomaly_severity=alt["anom"].severity,  # type: ignore[union-attr]
                    expected_latency_ms=c.avg_latency_ms,
                    estimated_cost=float(alt["est_cost"]),
                )
            )
        cg: GatewayCandidateInput = chosen["cand"]  # type: ignore[assignment]
        return RoutingRecommendResponse(
            selected_gateway_id=cg.gateway_id,
            selected_gateway_name=cg.name,
            policy_used="contextual_bandit_with_safety",
            decision_explanation=(
                f"Selected {cg.name} via LinUCB + safety rules: failure risk {float(chosen['fail_prob']):.1%}, "
                f"latency {cg.avg_latency_ms:.0f} ms, fee {cg.fee_bps:.0f} bps, anomaly {chosen['anom'].severity}."  # type: ignore[union-attr]
            ),
            predicted_risk=float(chosen["fail_prob"]),
            expected_latency_ms=cg.avg_latency_ms,
            estimated_processing_cost=float(chosen["est_cost"]),
            bandit_ucb_score=float(chosen["score"]),
            decision_timestamp_utc=datetime.now(timezone.utc).isoformat(),
            rejected_alternatives=rejected,
        )

    # Deterministic emergency fallback if all candidates tripped safety rules: pick lowest failure prob non-DOWN
    non_down = [c for c in req.candidates if c.status != "DOWN"] or list(req.candidates)
    best = min(non_down, key=lambda c: (c.rolling_failure_rate, c.avg_latency_ms))
    return RoutingRecommendResponse(
        selected_gateway_id=best.gateway_id,
        selected_gateway_name=best.name,
        policy_used="deterministic_safety_fallback",
        decision_explanation=(
            f"All gateways exceeded safety thresholds; deterministic fallback selected {best.name} "
            f"with lowest rolling failure rate ({best.rolling_failure_rate:.1%})."
        ),
        predicted_risk=best.rolling_failure_rate,
        expected_latency_ms=best.avg_latency_ms,
        estimated_processing_cost=round(req.amount * (best.fee_bps / 10000.0), 2),
        bandit_ucb_score=0.0,
        decision_timestamp_utc=datetime.now(timezone.utc).isoformat(),
        rejected_alternatives=rejected,
    )
