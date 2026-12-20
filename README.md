# WealthCheck 360 - Personal Financial Health Diagnostics (PWA)

> **The World's #1 Multi-Class Financial Health Diagnostics & Private Wealth Advisory Platform**  
> Built as a Progressive Web Application (PWA) with a **Public Services Landing Page**, **Production Google Firebase Firestore Integration**, **One-Time Diagnostic Report Pricing**, **The Black Swan Crisis Fire-Drill**, **Hidden Wealth Leakage Scanner**, **WealthCheck AI Copilot**, and **Executive 9-Slide Diagnostic PDF Reports**.

---

## 🔥 Production Google Firebase Setup (100% Free Forever)

WealthCheck 360 uses **Google Cloud Firestore & Firebase Auth** for real user authentication, multi-device synchronization, and encrypted client assessment dossiers. The Firebase Spark plan is **completely free forever** (no credit card required) with generous limits:
- **50,000 Monthly Active Users (MAUs)** for Firebase Authentication
- **50,000 Reads & 20,000 Writes daily** on Cloud Firestore
- **Automatic offline persistence** via IndexedDB across browser tabs

Follow these simple steps to link your Firebase project:

### 1. Create a Free Firebase Project
1. Log in to [console.firebase.google.com](https://console.firebase.google.com/) and click **"Add project"** (e.g., `WealthCheck360`).
2. Accept the terms and click **Continue** (Google Analytics is optional).

### 2. Enable Authentication & Cloud Firestore
1. In the left sidebar, navigate to **Build &rarr; Authentication**. Click **Get started**, choose **Email/Password**, and enable it.
2. In the left sidebar, navigate to **Build &rarr; Firestore Database**. Click **Create database**, choose your nearest region (e.g. `asia-south1` for India / Mumbai), and select **Start in production mode** (or test mode).
3. In the **Rules** tab of Firestore, paste the production security rules from [`firestore.rules`](./firestore.rules) and click **Publish**:
   ```javascript
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{userId} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
       match /assessments/{assessmentId} {
         allow read, update, delete: if request.auth != null && resource.data.userId == request.auth.uid;
         allow create: if request.auth != null && request.resource.data.userId == request.auth.uid;
       }
       match /wealth_reports/{reportId} {
         allow read, update, delete: if request.auth != null && resource.data.userId == request.auth.uid;
         allow create: if request.auth != null && request.resource.data.userId == request.auth.uid;
       }
     }
   }
   ```

### 3. Register Web App & Connect Credentials
1. Go to **Project Settings** (gear icon) &rarr; **General** &rarr; scroll down to **"Your apps"** &rarr; click the Web icon (`</>`).
2. Name the app (e.g., `wealthcheck-web`) and copy the `firebaseConfig` object.
3. Link your credentials in either of two ways:
   - **Option A (In-App UI - Recommended)**:
     1. Open WealthCheck 360 in your browser at `http://localhost:5173`.
     2. Click the **"Connect Firebase"** badge in the top-right header.
     3. Paste either your `apiKey` and `projectId`, or paste the entire `firebaseConfig` snippet into the raw box.
     4. Click **Save & Connect**. The indicator turns green (`Firebase: <project-id>`).
   - **Option B (Configuration File)**:
     Open [`js/firebase-config.js`](./js/firebase-config.js) and fill in your keys:
     ```javascript
     window.FIREBASE_CONFIG = {
       apiKey: "AIzaSy...",
       authDomain: "wealthcheck-360.firebaseapp.com",
       projectId: "wealthcheck-360",
       storageBucket: "wealthcheck-360.appspot.com",
       messagingSenderId: "...",
       appId: "..."
     };
     ```

---

## 🌟 Production-Ready Architecture & Core Features

### 1. Clean Production Authentication & Data Store
- **Real Firebase Auth**: Email & Password sign-up and sign-in with live session listeners (`onAuthStateChanged`).
- **Cloud Firestore Storage**: Collections for `users/{uid}`, `assessments/{docId}`, and `wealth_reports/{docId}`.
- **Zero Dummy Data**: No pre-filled mock accounts or dummy profiles. New users start with a clean slate and enter their own numbers.
- **Offline-First Resilience**: If offline or before linking cloud keys, assessments persist securely in LocalStorage and automatically sync to Cloud Firestore when reconnected.

### 2. Flagship Fiduciary USPs (Unmatched in the Market)
- **The Black Swan Financial Fire-Drill (Crisis Resilience Simulator)**:
  - Stress-tests the family balance sheet against 4 catastrophic shocks: 12-Month Job Loss, Severe -35% Market Crash, ₹25 Lakh Critical Illness, and Premature Loss of Breadwinner.
  - Interactive Fiduciary Shield Activator to test defensive buffers in real time.
- **Hidden Wealth Leakage Scanner (Fee & Friction Audit)**:
  - Exposes unforced capital drags: regular fund distributor commissions, active management overlap fees, lazy bank cash, missed Section 112A annual LTCG exemptions, and Old Regime tax surcharges.

### 3. WealthCheck AI Copilot
- **Context-Aware CFP Intelligence**: Answers client queries by dynamically referencing their active net worth, runway, HLV shortfall, and overlap percentage.
- **Optional Gemini API Integration**: Toggle between built-in fiduciary deterministic engine and live Google Gemini 1.5 Flash models.

### 4. Executive 9-Page Landscape PDF Diagnostic Dossier
- Professional presentation layout formatted for print and PDF saving (no blank slides, zero page roll-overs).
- Incorporates radar diagnostics, debt amortization traps, insurance stress tests, 10-year wealth projections, and prioritized action roadmaps.

---

## 🚀 Running Locally

```bash
cd wealthcheck_pwa
node serve.js
```
Open `http://localhost:5173` in your browser.
