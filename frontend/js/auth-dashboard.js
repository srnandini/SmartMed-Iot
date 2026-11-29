// frontend/js/auth-dashboard.js
import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";

const authLoader = document.getElementById("auth-loader");
const loginScreen = document.getElementById("login-screen");
const appShell = document.getElementById("app-shell");
const loginForm = document.getElementById("login-form");
const loginBtn = document.getElementById("login-btn");
const loginError = document.getElementById("login-error");
const logoutBtn = document.getElementById("logout-btn");
const caregiverInfo = document.getElementById("caregiver-info");

let currentUser = null;

function enforceLockedState() {
  authLoader.hidden = true;
  authLoader.style.display = "none";

  appShell.hidden = true;
  appShell.style.display = "none";

  loginScreen.hidden = false;
  loginScreen.style.display = "flex";

  caregiverInfo.textContent = "Not signed in";
  document.getElementById("stat-residents").textContent = "0";
  document.getElementById("stat-schedules").textContent = "0";
  document.getElementById("stat-medicines").textContent = "0";
  document.getElementById("stat-alerts").textContent = "0";
  document.getElementById("recent-activity-list").innerHTML =
    '<p class="empty-state">No locker activity recorded yet.</p>';
}

function showAuthenticatedApp(user) {
  authLoader.hidden = true;
  authLoader.style.display = "none";

  loginScreen.hidden = true;
  loginScreen.style.display = "none";

  appShell.hidden = false;
  appShell.style.display = "flex";

  caregiverInfo.textContent = user.email;
}

// Tamper guard: prevent revealing #app-shell via DevTools while signed out
const domGuard = new MutationObserver(() => {
  if (!currentUser && (!appShell.hidden || appShell.style.display !== "none")) {
    enforceLockedState();
  }
});
domGuard.observe(appShell, {
  attributes: true,
  attributeFilter: ["hidden", "style", "class"]
});

// Auth state listener (single source of truth)
onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (user) {
    showAuthenticatedApp(user);
    await loadDashboardStats();
  } else {
    enforceLockedState();
  }
});

// Login form submission
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.hidden = true;
  loginBtn.disabled = true;
  loginBtn.textContent = "Signing in...";

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    loginForm.reset();
  } catch (err) {
    loginError.textContent = formatAuthError(err.code);
    loginError.hidden = false;
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "Sign In";
  }
});

// Logout button
logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
  currentUser = null;
  enforceLockedState();
});

// Sidebar navigation (only active when authenticated)
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (!currentUser) return;

    document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    const target = btn.dataset.section;
    document.getElementById("page-title").textContent = btn.textContent;

    document.querySelectorAll(".content-section").forEach((sec) => {
      sec.hidden = sec.id !== `section-${target}`;
    });
  });
});

// Load Firestore summary metrics after authentication
async function loadDashboardStats() {
  if (!currentUser) return;

  try {
    const [residentsSnap, schedulesSnap, medicinesSnap, alertsSnap] = await Promise.all([
      getDocs(collection(db, "residents")),
      getDocs(collection(db, "schedules")),
      getDocs(collection(db, "medicines")),
      getDocs(query(collection(db, "alerts"), where("status", "==", "active")))
    ]);

    if (!currentUser) return;

    document.getElementById("stat-residents").textContent = residentsSnap.size;
    document.getElementById("stat-schedules").textContent = schedulesSnap.size;
    document.getElementById("stat-medicines").textContent = medicinesSnap.size;
    document.getElementById("stat-alerts").textContent = alertsSnap.size;

    const activitySnap = await getDocs(
      query(collection(db, "locker_activity"), orderBy("timestamp", "desc"), limit(5))
    );

    const listEl = document.getElementById("recent-activity-list");
    if (activitySnap.empty) {
      listEl.innerHTML = '<p class="empty-state">No locker activity recorded yet.</p>';
      return;
    }

    listEl.innerHTML = "";
    activitySnap.forEach((docSnap) => {
      const item = docSnap.data();
      const row = document.createElement("div");
      row.className = "activity-row";
      row.innerHTML = `
        <span><strong>${item.locker_id || "Locker"}</strong> — ${item.action || "Event"} (${item.resident_id || "Resident"})</span>
        <span class="empty-state">${item.status || ""}</span>
      `;
      listEl.appendChild(row);
    });
  } catch (err) {
    console.error("Error loading dashboard stats:", err);
  }
}

function formatAuthError(code) {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Invalid caregiver email or password.";
    case "auth/too-many-requests":
      return "Too many failed attempts. Please wait a moment and try again.";
    default:
      return `Sign-in failed (${code}).`;
  }
}