import numpy as np
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.ensemble import IsolationForest


def get_synthetic_activity():
    """Create sample normal and unusual locker events for R001-R003 / L001-L003."""
    rows = [
        {"resident_id": "R001", "locker_id": "L001", "slot": "Morning", "delay_minutes": 5, "access_attempts": 1, "access_frequency": 3, "hour_of_day": 8},
        {"resident_id": "R001", "locker_id": "L001", "slot": "Afternoon", "delay_minutes": 10, "access_attempts": 1, "access_frequency": 3, "hour_of_day": 13},
        {"resident_id": "R001", "locker_id": "L001", "slot": "Night", "delay_minutes": 7, "access_attempts": 1, "access_frequency": 3, "hour_of_day": 21},
        {"resident_id": "R002", "locker_id": "L002", "slot": "Morning", "delay_minutes": 3, "access_attempts": 1, "access_frequency": 3, "hour_of_day": 8},
        {"resident_id": "R002", "locker_id": "L002", "slot": "Afternoon", "delay_minutes": 12, "access_attempts": 1, "access_frequency": 3, "hour_of_day": 14},
        {"resident_id": "R002", "locker_id": "L002", "slot": "Night", "delay_minutes": 6, "access_attempts": 1, "access_frequency": 3, "hour_of_day": 20},
        {"resident_id": "R003", "locker_id": "L003", "slot": "Morning", "delay_minutes": 8, "access_attempts": 1, "access_frequency": 3, "hour_of_day": 9},
        {"resident_id": "R003", "locker_id": "L003", "slot": "Afternoon", "delay_minutes": 4, "access_attempts": 1, "access_frequency": 3, "hour_of_day": 13},
        {"resident_id": "R003", "locker_id": "L003", "slot": "Night", "delay_minutes": 11, "access_attempts": 1, "access_frequency": 3, "hour_of_day": 21},
        {"resident_id": "R001", "locker_id": "L001", "slot": "Morning", "delay_minutes": 6, "access_attempts": 1, "access_frequency": 3, "hour_of_day": 8},
        {"resident_id": "R001", "locker_id": "L001", "slot": "Morning", "delay_minutes": 115, "access_attempts": 4, "access_frequency": 6, "hour_of_day": 10},
        {"resident_id": "R002", "locker_id": "L002", "slot": "Night", "delay_minutes": 20, "access_attempts": 3, "access_frequency": 5, "hour_of_day": 2},
    ]
    return pd.DataFrame(rows)


def explain_activity(row):
    """Explain unusual locker access patterns without claiming pill intake."""
    reasons = []
    if row["delay_minutes"] > 45:
        reasons.append(f"delayed by {int(row['delay_minutes'])} mins")
    if row["access_attempts"] > 2:
        reasons.append(f"{int(row['access_attempts'])} access attempts")
    if row["access_frequency"] > 4:
        reasons.append(f"high daily access count ({int(row['access_frequency'])})")
    if row["hour_of_day"] < 6 or row["hour_of_day"] > 22:
        reasons.append(f"unusual hour ({int(row['hour_of_day'])}:00)")

    if not reasons:
        return "Locker access pattern looks normal compared to baseline."
    return "Unusual locker pattern: " + ", ".join(reasons) + " (does not confirm pill intake)."


def analyze_activities(df, contamination=0.15):
    """Train Isolation Forest on synthetic + provided activity and score rows."""
    features = ["delay_minutes", "access_attempts", "access_frequency", "hour_of_day"]
    model = IsolationForest(contamination=contamination, random_state=42)
    preds = model.fit_predict(df[features])
    raw_scores = model.decision_function(df[features])

    results = df.copy()
    results["is_anomaly"] = preds == -1
    results["anomaly_score"] = np.round(raw_scores, 4)
    results["explanation"] = [explain_activity(r) for _, r in results.iterrows()]
    return results


# --- FastAPI Setup ---
app = FastAPI(title="SmartMed ML Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class LockerEventInput(BaseModel):
    resident_id: str
    locker_id: str
    slot: str
    delay_minutes: float
    access_attempts: int
    access_frequency: int
    hour_of_day: int


@app.get("/")
def root():
    return {"status": "SmartMed ML service running"}


@app.post("/analyze-event")
def analyze_event(event: LockerEventInput):
    base_df = get_synthetic_activity()
    combined_df = pd.concat([base_df, pd.DataFrame([event.model_dump()])], ignore_index=True)
    scored = analyze_activities(combined_df)
    last_row = scored.iloc[-1].to_dict()
    return {
        "resident_id": last_row["resident_id"],
        "locker_id": last_row["locker_id"],
        "slot": last_row["slot"],
        "is_anomaly": bool(last_row["is_anomaly"]),
        "anomaly_score": float(last_row["anomaly_score"]),
        "explanation": last_row["explanation"],
    }


if __name__ == "__main__":
    sample_df = get_synthetic_activity()
    scored_df = analyze_activities(sample_df)
    for _, r in scored_df.iterrows():
        status = "ANOMALY" if r["is_anomaly"] else "NORMAL"
        print(
            f"[{status}] {r['resident_id']} ({r['locker_id']} - {r['slot']}) | "
            f"score={r['anomaly_score']} | {r['explanation']}"
        )