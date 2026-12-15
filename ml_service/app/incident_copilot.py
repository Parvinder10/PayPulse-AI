"""Provider-independent AI Incident Copilot (OpenAI / Anthropic / Ollama / Deterministic Fallback)."""

import json
import os
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

import httpx

from app.schemas import IncidentAnalyzeRequest, IncidentAnalyzeResponse

INCIDENT_HISTORY: List[Dict[str, Any]] = []


def _redact_sensitive(text: str) -> str:
    """Never pass card PANs, CVVs, or API tokens into LLM prompts."""
    masked = re.sub(r"\b(?:\d[ -]*?){13,19}\b", "[REDACTED_PAN]", text)
    masked = re.sub(r"(?i)\b(cvv|cvc|api_key|secret|token)\s*[:=]\s*['\"]?[^\s'\"]+['\"]?", r"\1=[REDACTED]", masked)
    return masked


def _deterministic_incident_analysis(req: IncidentAnalyzeRequest) -> IncidentAnalyzeResponse:
    inc_id = req.incident_id or f"INC-{uuid.uuid4().hex[:8].upper()}"
    m = req.metrics or {}
    fail_rate = float(m.get("rolling_failure_rate", 0.0))
    lat = float(m.get("avg_latency_ms", 0.0))
    timeout_r = float(m.get("timeout_rate", 0.0))
    http_5xx = float(m.get("http_5xx_rate", 0.0))
    anom_score = float(m.get("anomaly_score", 0.0))

    hypotheses: List[str] = []
    citations: List[str] = [f"gateway={req.gateway_id}", f"severity={req.severity}"]
    if fail_rate >= 0.08:
        hypotheses.append(f"Elevated rolling failure rate ({fail_rate:.1%}) indicates upstream bank or PSP instability.")
        citations.append(f"rolling_failure_rate={fail_rate:.4f}")
    if lat >= 450.0 or timeout_r >= 0.04:
        hypotheses.append(f"Latency surge ({lat:.0f} ms) and timeout rate ({timeout_r:.1%}) suggest connection-pool saturation.")
        citations.append(f"avg_latency_ms={lat:.1f}")
        citations.append(f"timeout_rate={timeout_r:.4f}")
    if http_5xx >= 0.03:
        hypotheses.append(f"HTTP 5xx burst ({http_5xx:.1%}) points to processor-side server errors.")
        citations.append(f"http_5xx_rate={http_5xx:.4f}")
    if anom_score >= 0.58:
        citations.append(f"isolation_forest_score={anom_score:.3f}")

    uncertainty = None
    if not hypotheses:
        hypotheses.append("Insufficient degraded telemetry metrics to isolate a single root cause.")
        uncertainty = "Evidence is sparse; verify PSP status page and recent reconciliation logs before manual failover."

    pattern = (
        "Latency + Timeout Saturation"
        if (lat >= 450.0 and timeout_r >= 0.03)
        else ("Upstream 5xx Burst" if http_5xx >= 0.03 else "Transient / Unconfirmed Degradation")
    )

    timeline = [
        {
            "timestamp_utc": str(ev.get("timestamp_utc") or datetime.now(timezone.utc).isoformat()),
            "event": str(ev.get("message") or ev.get("event") or "Gateway telemetry alert recorded"),
        }
        for ev in req.audit_events[:6]
    ] or [
        {"timestamp_utc": datetime.now(timezone.utc).isoformat(), "event": f"Incident {inc_id} opened for {req.gateway_id}"}
    ]

    summary = (
        f"[{req.severity}] {req.title} on {req.gateway_id}: pattern={pattern}. "
        f"Observed failure_rate={fail_rate:.1%}, latency={lat:.0f} ms, anomaly_score={anom_score:.2f}."
    )
    if req.question:
        summary += f" Q&A context: '{_redact_sensitive(req.question[:140])}'."

    recs = [
        f"Keep {req.gateway_id} circuit breaker monitored; shift new traffic via /routing/recommend if failure risk >= 45%.",
        "Reconcile all PENDING transactions on the affected gateway before any retry or reroute to prevent duplicate charges.",
        "Verify downstream issuer bank health metrics before restoring full traffic weight.",
    ]

    return IncidentAnalyzeResponse(
        incident_id=inc_id,
        gateway_id=req.gateway_id,
        provider_used="deterministic_fallback",
        model_id="paypulse-copilot-rules-v1",
        summary=summary,
        root_cause_hypotheses=hypotheses,
        failure_pattern=pattern,
        recovery_recommendations=recs,
        timeline=timeline,
        evidence_citations=citations,
        uncertainty_note=uncertainty,
        autonomous_execution_allowed=False,
    )


def analyze_incident(req: IncidentAnalyzeRequest) -> IncidentAnalyzeResponse:
    det = _deterministic_incident_analysis(req)
    pref = (req.preferred_provider or os.getenv("PAYPULSE_LLM_PROVIDER") or "auto").lower()

    system_prompt = (
        "You are PayPulse AI Incident Copilot. Analyze ONLY the structured gateway telemetry JSON provided. "
        "Never fabricate metrics, never output card/secret data, and never authorize autonomous payment execution. "
        "Return strict JSON with keys: summary (string), root_cause_hypotheses (list of strings), "
        "failure_pattern (string), recovery_recommendations (list of strings), uncertainty_note (string or null)."
    )
    safe_payload = _redact_sensitive(
        json.dumps(
            {
                "incident_id": det.incident_id,
                "gateway_id": req.gateway_id,
                "severity": req.severity,
                "title": req.title,
                "metrics": req.metrics,
                "audit_events": req.audit_events[:8],
                "question": req.question,
            }
        )
    )

    # Try OpenAI if configured
    openai_key = os.getenv("OPENAI_API_KEY", "")
    anthropic_key = os.getenv("ANTHROPIC_API_KEY", "")
    ollama_url = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")

    if pref in ("openai", "auto") and openai_key:
        try:
            r = httpx.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {openai_key}", "Content-Type": "application/json"},
                json={
                    "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                    "temperature": 0.1,
                    "response_format": {"type": "json_object"},
                    "messages": [{"role": "system", "content": system_prompt}, {"role": "user", "content": safe_payload}],
                },
                timeout=8.0,
            )
            r.raise_for_status()
            parsed = json.loads(r.json()["choices"][0]["message"]["content"])
            det.provider_used = "openai"
            det.model_id = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
            det.summary = str(parsed.get("summary") or det.summary)
            if isinstance(parsed.get("root_cause_hypotheses"), list):
                det.root_cause_hypotheses = [str(x) for x in parsed["root_cause_hypotheses"][:4]]
            if parsed.get("failure_pattern"):
                det.failure_pattern = str(parsed["failure_pattern"])
            if isinstance(parsed.get("recovery_recommendations"), list):
                det.recovery_recommendations = [str(x) for x in parsed["recovery_recommendations"][:4]]
            if parsed.get("uncertainty_note"):
                det.uncertainty_note = str(parsed["uncertainty_note"])
        except Exception:
            pass
    elif pref in ("anthropic", "auto") and anthropic_key:
        try:
            r = httpx.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": anthropic_key,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json={
                    "model": os.getenv("ANTHROPIC_MODEL", "claude-3-5-haiku-latest"),
                    "max_tokens": 500,
                    "system": system_prompt,
                    "messages": [{"role": "user", "content": safe_payload}],
                },
                timeout=8.0,
            )
            r.raise_for_status()
            txt = r.json()["content"][0]["text"]
            parsed = json.loads(txt)
            det.provider_used = "anthropic"
            det.model_id = os.getenv("ANTHROPIC_MODEL", "claude-3-5-haiku-latest")
            det.summary = str(parsed.get("summary") or det.summary)
        except Exception:
            pass
    elif pref == "ollama":
        try:
            r = httpx.post(
                f"{ollama_url.rstrip('/')}/api/chat",
                json={
                    "model": os.getenv("OLLAMA_MODEL", "qwen2.5-coder:7b"),
                    "stream": False,
                    "format": "json",
                    "messages": [{"role": "system", "content": system_prompt}, {"role": "user", "content": safe_payload}],
                },
                timeout=8.0,
            )
            r.raise_for_status()
            parsed = json.loads(r.json()["message"]["content"])
            det.provider_used = "ollama"
            det.model_id = os.getenv("OLLAMA_MODEL", "qwen2.5-coder:7b")
            det.summary = str(parsed.get("summary") or det.summary)
        except Exception:
            pass

    INCIDENT_HISTORY.insert(0, det.model_dump())
    del INCIDENT_HISTORY[40:]
    return det
