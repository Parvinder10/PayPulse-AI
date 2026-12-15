"""Reproducible data pipeline & synthetic multi-gateway telemetry dataset for PayPulse AI."""

import hashlib
import json
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd

ARTIFACTS_DIR = Path(__file__).resolve().parents[1] / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

GATEWAY_CATALOG: Dict[str, Dict[str, float | str]] = {
    "razorpay": {"name": "Razorpay Primary", "base_latency": 145.0, "base_fail": 0.018, "fee_bps": 195.0, "idx": 0},
    "stripe": {"name": "Stripe Global", "base_latency": 175.0, "base_fail": 0.014, "fee_bps": 230.0, "idx": 1},
    "payu": {"name": "PayU India", "base_latency": 190.0, "base_fail": 0.028, "fee_bps": 175.0, "idx": 2},
    "cashfree": {"name": "Cashfree Instant", "base_latency": 160.0, "base_fail": 0.022, "fee_bps": 185.0, "idx": 3},
}

FEATURE_COLUMNS: List[str] = [
    "gateway_idx",
    "log_amount",
    "volume_per_min",
    "rolling_success_rate",
    "rolling_failure_rate",
    "timeout_rate",
    "http_5xx_rate",
    "avg_latency_ms",
    "p95_latency_ms",
    "p99_latency_ms",
    "hour_of_day",
    "historical_gateway_score",
    "retry_frequency",
    "traffic_load_ratio",
]

FORBIDDEN_LEAKAGE_TOKENS = ("actual_", "target_", "label_", "post_txn", "future_")


def assert_no_leakage(cols: List[str]) -> None:
    for c in cols:
        low = c.lower()
        if any(tok in low for tok in FORBIDDEN_LEAKAGE_TOKENS):
            raise ValueError(f"Target leakage detected in feature column: {c}")


def features_from_dict(d: Dict[str, float | int | str]) -> List[float]:
    gw = str(d.get("gateway_id", "razorpay")).lower()
    gw_idx = float(GATEWAY_CATALOG.get(gw, {}).get("idx", 0))
    amount = max(1.0, float(d.get("amount", 500.0)))
    return [
        gw_idx,
        float(np.log1p(amount)),
        float(d.get("volume_per_min", 120.0)),
        float(d.get("rolling_success_rate", 0.97)),
        float(d.get("rolling_failure_rate", 0.03)),
        float(d.get("timeout_rate", 0.01)),
        float(d.get("http_5xx_rate", 0.01)),
        float(d.get("avg_latency_ms", 180.0)),
        float(d.get("p95_latency_ms", 340.0)),
        float(d.get("p99_latency_ms", 520.0)),
        float(d.get("hour_of_day", 14)),
        float(d.get("historical_gateway_score", 0.96)),
        float(d.get("retry_frequency", 0.02)),
        float(d.get("traffic_load_ratio", 0.55)),
    ]


def generate_synthetic_payment_dataset(n_rows: int = 3600, seed: int = 42) -> pd.DataFrame:
    """
    Generate a strictly chronological synthetic payment telemetry dataset.
    Clearly labeled synthetic: used because real PSP production logs are unavailable.
    Includes realistic diurnal traffic, gateway degradation bursts, and latency spikes.
    """
    assert_no_leakage(FEATURE_COLUMNS)
    rng = np.random.default_rng(seed)
    gateways = list(GATEWAY_CATALOG.keys())
    records: List[Dict[str, float | int | str]] = []

    base_ts = pd.Timestamp("2026-11-01T00:00:00Z")

    # Inject realistic degradation windows across the timeline
    outage_windows = [
        (420, 520, "payu", 0.24, 520.0),
        (1150, 1260, "razorpay", 0.19, 460.0),
        (1950, 2060, "cashfree", 0.22, 500.0),
        (2850, 2980, "payu", 0.28, 640.0),
        (3220, 3310, "stripe", 0.16, 420.0),
    ]

    # Track causal rolling metrics per gateway (updated strictly AFTER recording step t)
    gw_hist: Dict[str, List[int]] = {g: [0] * 25 for g in gateways}
    gw_lat_hist: Dict[str, List[float]] = {
        g: [float(GATEWAY_CATALOG[g]["base_latency"])] * 12 for g in gateways
    }

    for step in range(n_rows):
        ts = base_ts + pd.Timedelta(seconds=step * 45)
        hour = int(ts.hour)
        gw = gateways[step % len(gateways)]
        meta = GATEWAY_CATALOG[gw]

        # Diurnal traffic wave (peaks at 12:00-14:00 and 19:00-22:00 IST)
        diurnal = 0.5 + 0.45 * np.sin((hour - 8) * np.pi / 12.0) ** 2
        traffic_load = float(np.clip(diurnal + rng.normal(0.0, 0.12), 0.15, 2.2))
        volume_per_min = float(np.clip(80.0 + 180.0 * traffic_load + rng.normal(0, 15), 20.0, 500.0))
        amount = float(np.round(np.exp(rng.normal(6.3, 0.95)), 2))  # ~INR 150 to 15,000

        extra_fail = 0.0
        extra_lat = 0.0
        for s_idx, e_idx, target_gw, f_boost, l_boost in outage_windows:
            if s_idx <= step <= e_idx and gw == target_gw:
                extra_fail = f_boost
                extra_lat = l_boost
                break

        past_fails = gw_hist[gw][-25:]
        rolling_fail_rate = float(np.clip(np.mean(past_fails) + rng.normal(0.0, 0.004), 0.0, 1.0))
        rolling_success_rate = float(round(1.0 - rolling_fail_rate, 4))

        base_lat = float(meta["base_latency"])
        lat_noise = float(rng.gamma(shape=3.0, scale=18.0))
        avg_lat = float(
            np.clip(0.35 * np.mean(gw_lat_hist[gw][-6:]) + 0.65 * (base_lat + 45.0 * traffic_load + extra_lat) + lat_noise - 45.0, 60.0, 2400.0)
        )
        p95_lat = float(round(avg_lat * rng.uniform(1.45, 1.95), 2))
        p99_lat = float(round(p95_lat * rng.uniform(1.25, 1.65), 2))

        timeout_rate = float(np.clip(0.004 + (max(0.0, avg_lat - 280.0) / 1600.0) + extra_fail * 0.35 + rng.normal(0, 0.003), 0.0, 0.8))
        http_5xx_rate = float(np.clip(0.005 + extra_fail * 0.45 + rolling_fail_rate * 0.15 + rng.normal(0, 0.004), 0.0, 0.8))
        retry_freq = float(np.clip(0.01 + rolling_fail_rate * 0.35 + timeout_rate * 0.35, 0.0, 0.9))
        hist_gw_score = float(np.clip(1.0 - float(meta["base_fail"]) * 2.0 - rolling_fail_rate * 0.4, 0.1, 0.99))

        # True latent failure probability (pre-execution ground truth mechanism)
        logit = (
            -3.75
            + 3.2 * rolling_fail_rate
            + 4.5 * timeout_rate
            + 5.0 * http_5xx_rate
            + 0.0028 * max(0.0, avg_lat - 240.0)
            + 0.35 * max(0.0, traffic_load - 1.2)
            + 0.18 * max(0.0, np.log1p(amount) - 7.5)
            + extra_fail * 6.5
        )
        true_prob = float(1.0 / (1.0 + np.exp(-logit)))
        label_failed = int(rng.random() < true_prob)
        actual_latency = float(np.clip(avg_lat + rng.normal(0.0, 22.0) + (180.0 if label_failed else 0.0), 50.0, 3500.0))

        records.append(
            {
                "step": step,
                "timestamp_utc": ts.isoformat(),
                "dataset_source": "synthetic_payment_telemetry",
                "gateway_id": gw,
                "gateway_idx": int(meta["idx"]),
                "amount": amount,
                "log_amount": round(float(np.log1p(amount)), 4),
                "volume_per_min": round(volume_per_min, 2),
                "rolling_success_rate": rolling_success_rate,
                "rolling_failure_rate": round(rolling_fail_rate, 4),
                "timeout_rate": round(timeout_rate, 4),
                "http_5xx_rate": round(http_5xx_rate, 4),
                "avg_latency_ms": round(avg_lat, 2),
                "p95_latency_ms": p95_lat,
                "p99_latency_ms": p99_lat,
                "hour_of_day": hour,
                "historical_gateway_score": round(hist_gw_score, 4),
                "retry_frequency": round(retry_freq, 4),
                "traffic_load_ratio": round(traffic_load, 4),
                "label_failed": label_failed,
                "actual_latency_ms": round(actual_latency, 2),
            }
        )

        # Update causal history AFTER recording step t
        gw_hist[gw].append(label_failed)
        gw_lat_hist[gw].append(actual_latency)

    df = pd.DataFrame(records)
    csv_path = ARTIFACTS_DIR / "synthetic_payment_events.csv"
    df.to_csv(csv_path, index=False)

    meta_out = {
        "dataset_source": "synthetic_payment_telemetry",
        "rows": len(df),
        "positive_failures": int(df["label_failed"].sum()),
        "positive_rate": round(float(df["label_failed"].mean()), 4),
        "sha256_16": hashlib.sha256(csv_path.read_bytes()).hexdigest()[:16],
        "chronological_range": [df["timestamp_utc"].iloc[0], df["timestamp_utc"].iloc[-1]],
        "gateways": list(GATEWAY_CATALOG.keys()),
    }
    (ARTIFACTS_DIR / "dataset_metadata.json").write_text(json.dumps(meta_out, indent=2), encoding="utf-8")
    return df


def load_or_generate_dataset() -> pd.DataFrame:
    csv_path = ARTIFACTS_DIR / "synthetic_payment_events.csv"
    if csv_path.exists():
        return pd.read_csv(csv_path)
    return generate_synthetic_payment_dataset()
