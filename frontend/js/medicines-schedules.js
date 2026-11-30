import { db } from "./firebase-config.js";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const medicinesCol = collection(db, "medicines");
const schedulesCol = collection(db, "schedules");

// --- MEDICINES CRUD ---
export async function addMedicine({ medicine_name, dosage, instructions, stock_quantity, expiry_date }) {
  const docRef = await addDoc(medicinesCol, {
    medicine_name: medicine_name.trim(),
    dosage: dosage.trim(),
    instructions: instructions.trim(),
    stock_quantity: Number(stock_quantity),
    expiry_date,
    created_at: serverTimestamp()
  });
  return docRef.id;
}

export async function getAllMedicines() {
  const snapshot = await getDocs(medicinesCol);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function updateMedicine(id, updatedFields) {
  const medRef = doc(db, "medicines", id);
  await updateDoc(medRef, {
    ...updatedFields,
    stock_quantity: Number(updatedFields.stock_quantity)
  });
}

export async function deleteMedicine(id) {
  await deleteDoc(doc(db, "medicines", id));
}

// --- SCHEDULES CRUD ---
export async function addSchedule(scheduleData) {
  const docRef = await addDoc(schedulesCol, {
    resident_id: scheduleData.resident_id,
    locker_id: scheduleData.locker_id,
    medicine_id: scheduleData.medicine_id,
    medicine_name: scheduleData.medicine_name,
    dosage: scheduleData.dosage,
    slot: scheduleData.slot,
    scheduled_time: scheduleData.scheduled_time,
    status: scheduleData.status || "Active",
    created_at: serverTimestamp()
  });
  return docRef.id;
}

export async function getAllSchedules() {
  const snapshot = await getDocs(schedulesCol);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function deleteSchedule(id) {
  await deleteDoc(doc(db, "schedules", id));
}
