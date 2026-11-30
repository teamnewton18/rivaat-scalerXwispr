# Rivaat (रिवात) — Aapki Local Dukaan, Ab Ghar Par

> **Hyperlocal "Try-at-Home" Clothing Commerce Platform • ₹0 Advance Doorstep Trials • 3 Role Portals (Customer, Shopkeeper, Delivery Partner)**

---

## 🌟 Overview

**Rivaat** connects traditional, generational local clothing stores (Chandni Chowk, Lajpat Nagar, South Extension, Karol Bagh) directly to neighborhood households for **₹0 upfront doorstep home trials**.

- **Zero Upfront Blocked Cash**: Customers pick up to **10 garments** for a home trial with **₹0 advance**.
- **Same-Day Delivery SLA**: `≤10 km` delivers **Same-Day**; `>10 km` triggers **2-Day inter-zone delivery**.
- **Fair Merchant Economics**: Only **8% Rivaat commission** — local clothing stores keep **92% direct payout**.
- **3-Way Spot POS Billing**: Delivery Saathi riders generate an itemized multi-shop digital receipt at the customer's doorstep after the trial, syncing live with Customer, Rider, and Shopkeeper dashboards.

---

## 👥 Role Portals & Auth Flow

1. **First Page Gateway (Login / Sign Up / Skip)**:
   - Visitors land on the **Welcome to Rivaat** Auth Gateway with full **Login** and **Sign Up** flows across all 3 roles + 1-Click Demo logins.
   - **Skip Option**: Clicking *"Skip for now — Browse Customer Storefront"* unlocks **Customer Page (Guest view)** only.
2. **Customer Page**:
   - Browse local outfits, inspect fabric weave details, check Product Sales & Revenue Leaderboard (`Units Bika` & `Total Sales Aayi`), manage ₹0 Trial Bag (up to 10 clothes), and view instant digital bills.
3. **Shopkeeper Portal**:
   - Live item-by-item **Samaan Bika & Sales Tracker**, net **92% direct merchant payout** calculations, active home trial queue, and instant `<0.1ms` catalog garment upload.
4. **Delivery Partner Portal ("Rivaat Saathi")**:
   - Multi-shop pickup itinerary checklist, doorstep Keep vs. Return toggling, spot cash/POS payment collection, thermal receipt preview, and segregated multi-shop return routing.

---

## 🎙️ 100% Public Voice AI (Zero Private APIs · Zero Secret Keys)

- **In-Browser Open-Source Whisper (`onnx-community/whisper-base` via `@huggingface/transformers`)**: Runs locally in a background Web Worker using WebGPU / WebAssembly from public Hugging Face open weights (cached in IndexedDB after first load) — **no OpenAI API keys or private servers required**.
- **Regional Indian Voice Commands & Audio Feedback**: Supports **10 modes** (`English`, `Hinglish`, `Hindi`, `Bengali`, `Telugu`, `Tamil`, `Marathi`, `Gujarati`, `Kannada`, `Malayalam`) with bundled studio neural `.mp3` clips + standard browser `Web Speech API` (`Browser Mic` instant toggle + `window.speechSynthesis`).

---

## 🐳 Run with Docker (One Command — Port 3000)

No `.env` file, credentials, or private API keys are needed:

```bash
docker compose up --build
```

Then open **`http://localhost:3000`** in your browser.

---

## 💻 Local Development

```bash
npm install
npm run dev
```

Or build and serve the production bundle on port `3000`:

```bash
npm run build
npm start
```

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6
- **Styling**: Tailwind CSS (Light & Dark luxury themes, mobile-first layout + bottom navigation bar)
- **Icons & FX**: Lucide React, Canvas Confetti
- **Container**: Multi-stage Node 20 Alpine Docker image serving production build on port `3000`
