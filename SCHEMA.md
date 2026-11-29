\# SmartMed Firestore Schema



\*\*Project ID:\*\* `smartmed-iot-1d8c2`

\*\*Standard IDs:\*\* Residents `R001`–`R003`, Lockers `L001`–`L003`



\## Collections



1\. `caregivers` — Caregiver profiles and login/role metadata.

2\. `residents` — Resident profiles (`R001`–`R003`), room/care notes, and assigned locker IDs (`L001`–`L003`).

3\. `medicines` — Medication details (name, dosage, instructions, stock/quantity).

4\. `schedules` — Scheduled medication times, resident/medicine links, and dose status.

5\. `locker\_activity` — IoT dispenser and face-recognition events (locker ID, timestamp, status/action).

6\. `alerts` — Missed doses, low stock, or dispenser alerts requiring caregiver attention.

