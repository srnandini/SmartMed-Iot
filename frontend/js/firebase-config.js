// frontend/js/firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCD2qwysImnv_Bk0s9kZCSmeUPODHVaRP8",
  authDomain: "smartmed-iot-1d8c2.firebaseapp.com",
  projectId: "smartmed-iot-1d8c2",
  storageBucket: "smartmed-iot-1d8c2.firebasestorage.app",
  messagingSenderId: "704162941457",
  appId: "1:704162941457:web:ae6928dd33ebecbbe0bfb0",
  measurementId: "G-3GMMNJEP27"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);