import {
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";

const ML_API_URL = "http://127.0.0.1:8000/analyze-event";

const sampleEvents = [
  {
    resident_id: "R001",
    locker_id: "L001",
    slot: "Morning",
    delay_minutes: 5,
    access_attempts: 1,
    access_frequency: 3,
    hour_of_day: 8,
    action: "Locker opened",
    status: "Normal locker routine"
  },
  {
    resident_id: "R002",
    locker_id: "L002",
    slot: "Night",
    delay_minutes: 120,
    access_attempts: 4,
    access_frequency: 6,
    hour_of_day: 2,
    action: "Repeated night locker access",
    status: "Flagged pattern"
  },
  {
    resident_id: "R003",
    locker_id: "L003",
    slot: "Afternoon",
    delay_minutes: 10,
    access_attempts: 1,
    access_frequency: 3,
    hour_of_day: 13,
    action: "Locker opened",
    status: "Normal locker routine"
  }
];

let activityLog = [];
let alertsList = [];

function fallbackAnalyzeEvent(event) {
  const reasons = [];
  if (event.delay_minutes > 60) reasons.push(`high delay (${event.delay_minutes} mins)`);
  if (event.access_attempts >= 3) reasons.push(`${event.access_attempts} access attempts`);
  if (event.access_frequency >= 5) reasons.push(`elevated access frequency (${event.access_frequency})`);
  if (event.hour_of_day < 6 || event.hour_of_day > 22) {
    reasons.push(`unusual hour (${event.hour_of_day}:00)`);
  }

  const isAnomaly = reasons.length > 0;
  return {
    is_anomaly: isAnomaly,
    anomaly_score: isAnomaly ? -0.08 : 0.06,
    explanation: isAnomaly
      ? `Unusual locker pattern: ${reasons.join(", ")} (does not confirm pill intake).`
      : "Normal locker access pattern within expected routine (does not confirm pill intake)."
  };
}

async function analyzeLockerEvent(event) {
  try {
    const response = await fetch(ML_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resident_id: event.resident_id,
        locker_id: event.locker_id,
        slot: event.slot,
        delay_minutes: Number(event.delay_minutes),
        access_attempts: Number(event.access_attempts),
        access_frequency: Number(event.access_frequency),
        hour_of_day: Number(event.hour_of_day)
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } catch {
    return fallbackAnalyzeEvent(event);
  }
}

export async function loadMonitoringData() {
  if (!auth.currentUser) return;

  try {
    const [activitySnap, alertsSnap] = await Promise.all([
      getDocs(query(collection(db, "locker_activity"), orderBy("timestamp", "desc"), limit(25))),
      getDocs(query(collection(db, "alerts"), orderBy("timestamp", "desc"), limit(25)))
    ]);

    activityLog = activitySnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        resident_id: data.resident_id || "R001",
        locker_id: data.locker_id || "L001",
        slot: data.slot || "Morning",
        delay_minutes: Number(data.delay_minutes ?? 0),
        access_attempts: Number(data.access_attempts ?? 1),
        access_frequency: Number(data.access_frequency ?? 3),
        hour_of_day: Number(data.hour_of_day ?? 9),
        action: data.action || "Locker event",
        status: data.status || "",
        timestamp: data.timestamp || "",
        ml: {
          is_anomaly: Boolean(data.is_anomaly),
          anomaly_score: Number(data.anomaly_score ?? 0),
          explanation: data.explanation || ""
        }
      };
    });

    alertsList = alertsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderMonitoringUI();
  } catch (err) {
    console.warn("Could not load Firestore monitoring data yet:", err);
    renderMonitoringUI();
  }
}

export function renderMonitoringUI() {
  const recentList = document.getElementById("recent-activity-list");
  const lockersSection = document.getElementById("section-lockers");
  const alertsSection = document.getElementById("section-alerts");
  const statAlerts = document.getElementById("stat-alerts");

  const activeAlerts = alertsList.filter((a) => !a.status || a.status === "active");
  if (statAlerts && auth.currentUser) {
    statAlerts.textContent = String(activeAlerts.length);
  }

  if (recentList && auth.currentUser && activityLog.length > 0) {
    recentList.innerHTML = activityLog
      .slice(0, 5)
      .map(
        (item) => `
        <div class="activity-row">
          <span><strong>${item.locker_id}</strong> — ${item.action} (${item.resident_id})</span>
          <span class="empty-state">${item.ml.is_anomaly ? "Flagged Pattern" : item.status || "Normal"}</span>
        </div>`
      )
      .join("");
  }

  if (lockersSection) {
    lockersSection.innerHTML = `
      <div class="panel">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <h3>Smart Locker Logs (L001–L003)</h3>
          <button type="button" id="simulate-event-btn" class="btn-primary" style="width:auto; padding:8px 14px;">
            Simulate Locker Event
          </button>
        </div>
        <div id="locker-events-list" class="list-container" style="margin-top:12px;">
          ${
            activityLog.length === 0
              ? `<p class="empty-state">No locker events logged yet. Click "Simulate Locker Event" to test.</p>`
              : activityLog
                  .map(
                    (item) => `
                  <div class="activity-row">
                    <div>
                      <strong>${item.resident_id}</strong> · Locker <strong>${item.locker_id}</strong> · ${item.slot} (${item.hour_of_day}:00)
                      <div class="empty-state">Delay: ${item.delay_minutes}m | Attempts: ${item.access_attempts} | Freq: ${item.access_frequency} | Score: ${Number(item.ml.anomaly_score).toFixed(4)}</div>
                      <div>${item.ml.explanation}</div>
                    </div>
                  </div>`
                  )
                  .join("")
          }
        </div>
      </div>
    `;

    const simBtn = document.getElementById("simulate-event-btn");
    if (simBtn) {
      simBtn.onclick = async () => {
        const nextSample = sampleEvents[activityLog.length % sampleEvents.length];
        await recordLockerEvent(nextSample);
      };
    }
  }

  if (alertsSection) {
    alertsSection.innerHTML = `
      <div class="panel">
        <h3>Caregiver Alerts</h3>
        <div id="alerts-list-container" class="list-container">
          ${
            alertsList.length === 0
              ? `<p class="empty-state">No anomaly alerts triggered yet.</p>`
              : alertsList
                  .map(
                    (alert) => `
                  <div class="activity-row">
                    <div>
                      <strong>${alert.resident_id} (${alert.locker_id})</strong> — Score: ${Number(alert.anomaly_score).toFixed(4)}
                      <div>${alert.explanation}</div>
                    </div>
                  </div>`
                  )
                  .join("")
          }
        </div>
      </div>
    `;
  }
}

export async function recordLockerEvent(rawEvent) {
  const event = {
    resident_id: rawEvent.resident_id || "R001",
    locker_id: rawEvent.locker_id || "L001",
    slot: rawEvent.slot || "Morning",
    delay_minutes: Number(rawEvent.delay_minutes ?? 0),
    access_attempts: Number(rawEvent.access_attempts ?? 1),
    access_frequency: Number(rawEvent.access_frequency ?? 3),
    hour_of_day: Number(rawEvent.hour_of_day ?? 9),
    action: rawEvent.action || "Locker access recorded",
    status: rawEvent.status || "Recorded",
    timestamp: new Date().toISOString()
  };

  const mlResult = await analyzeLockerEvent(event);
  const fullRecord = {
    ...event,
    is_anomaly: Boolean(mlResult.is_anomaly),
    anomaly_score: Number(mlResult.anomaly_score),
    explanation: mlResult.explanation,
    ml: mlResult
  };

  activityLog.unshift(fullRecord);

  if (mlResult.is_anomaly) {
    alertsList.unshift({
      resident_id: event.resident_id,
      locker_id: event.locker_id,
      slot: event.slot,
      status: "active",
      anomaly_score: Number(mlResult.anomaly_score),
      explanation: mlResult.explanation,
      timestamp: event.timestamp
    });
  }

  if (auth.currentUser) {
    try {
      await addDoc(collection(db, "locker_activity"), {
        resident_id: fullRecord.resident_id,
        locker_id: fullRecord.locker_id,
        slot: fullRecord.slot,
        delay_minutes: fullRecord.delay_minutes,
        access_attempts: fullRecord.access_attempts,
        access_frequency: fullRecord.access_frequency,
        hour_of_day: fullRecord.hour_of_day,
        action: fullRecord.action,
        status: mlResult.is_anomaly ? "Flagged pattern" : fullRecord.status,
        is_anomaly: fullRecord.is_anomaly,
        anomaly_score: fullRecord.anomaly_score,
        explanation: fullRecord.explanation,
        timestamp: fullRecord.timestamp
      });

      if (mlResult.is_anomaly) {
        await addDoc(collection(db, "alerts"), {
          resident_id: event.resident_id,
          locker_id: event.locker_id,
          slot: event.slot,
          status: "active",
          anomaly_score: Number(mlResult.anomaly_score),
          explanation: mlResult.explanation,
          timestamp: event.timestamp
        });
      }
    } catch (err) {
      console.warn("Could not save event to Firestore:", err);
    }
  }

  renderMonitoringUI();
  return fullRecord;
}

document.addEventListener("DOMContentLoaded", () => {
  renderMonitoringUI();
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      setTimeout(() => renderMonitoringUI(), 0);
    });
  });
});
