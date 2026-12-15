"""SHAP explainability for PayPulse payment failure predictions."""

from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import shap

from app.data_pipeline import FEATURE_COLUMNS
from app.schemas import ShapContribution


def explain_failure_prediction(
    bundle: Dict[str, Any],
    model_name: str,
    x_row: np.ndarray,
    top_k: int = 5,
) -> Tuple[List[ShapContribution], Optional[float], str]:
    """Compute per-prediction SHAP attributions using TreeExplainer or LinearExplainer."""
    base_val: Optional[float] = None
    shap_vals: Optional[np.ndarray] = None

    try:
        if model_name == "logistic_regression":
            pipe = bundle["models"]["logistic_regression"]
            scaler = pipe.named_steps["scaler"]
            clf = pipe.named_steps["clf"]
            x_scaled = scaler.transform(x_row)
            explainer = shap.LinearExplainer(clf, x_scaled)
            vals = explainer.shap_values(x_scaled)
            shap_vals = np.asarray(vals, dtype=float)[0]
            ev = explainer.expected_value
            base_val = float(ev[0] if isinstance(ev, (list, np.ndarray)) else ev)
        else:
            tree_model = bundle["base_tree_models"][model_name]
            explainer = shap.TreeExplainer(tree_model)
            vals = explainer.shap_values(x_row)
            arr = np.asarray(vals, dtype=float)
            if arr.ndim == 3:
                shap_vals = arr[0, :, 1]
            elif isinstance(vals, list) and len(vals) == 2:
                shap_vals = np.asarray(vals[1], dtype=float)[0]
            else:
                shap_vals = arr[0]
            ev = explainer.expected_value
            if isinstance(ev, (list, np.ndarray)):
                base_val = float(ev[1] if len(ev) > 1 else ev[0])
            else:
                base_val = float(ev)
    except Exception:
        return [], None, "SHAP unavailable; inspect calibrated probability and gateway health metrics."

    ranked = sorted(
        range(len(FEATURE_COLUMNS)),
        key=lambda j: abs(float(shap_vals[j])),
        reverse=True,
    )[:top_k]

    contribs: List[ShapContribution] = []
    pos_names: List[str] = []
    neg_names: List[str] = []
    for j in ranked:
        sv = round(float(shap_vals[j]), 4)
        direction = "increases_risk" if sv > 0.001 else ("decreases_risk" if sv < -0.001 else "neutral")
        if direction == "increases_risk":
            pos_names.append(f"{FEATURE_COLUMNS[j]} (+{sv:.3f})")
        elif direction == "decreases_risk":
            neg_names.append(f"{FEATURE_COLUMNS[j]} ({sv:.3f})")
        contribs.append(
            ShapContribution(
                feature=FEATURE_COLUMNS[j],
                value=round(float(x_row[0, j]), 4),
                shap_value=sv,
                direction=direction,  # type: ignore[arg-type]
            )
        )

    parts: List[str] = []
    if pos_names:
        parts.append("Risk increased by " + ", ".join(pos_names[:3]))
    if neg_names:
        parts.append("offset by " + ", ".join(neg_names[:2]))
    human_text = ("; ".join(parts) + ".") if parts else "Balanced baseline feature profile."
    return contribs, (round(base_val, 4) if base_val is not None else None), human_text
