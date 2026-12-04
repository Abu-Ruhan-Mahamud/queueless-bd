# QueueLess BD

**Bangla symptom triage, live OPD tokens and feature-phone booking for Bangladeshi public hospitals.**

Aethermind 2026 National Innovation Challenge · Category 2.2 Medical & Healthcare · UN SDG Target 3.8

**Live prototype:** https://queueless-bd-eta.vercel.app/

> **Round 1 status:** This repository contains only the **static frontend mockup** and documentation, as required by the Aethermind 2026 rulebook (§3.2, §5.3). There is no backend, database, API integration or AI/ML code here. All triage results, queues and dashboard numbers in the mockup are scripted sample data. Backend, database and AI work starts on **11 December 2026, 12:00 PM**, during the official build window.

## The problem

Patients at public hospitals such as Dhaka Medical College Hospital and Chittagong Medical College Hospital queue at a ticket counter, then queue again outside the department, often for hours. Critical patients stand in the same line as routine follow-ups, and brokers (*dalals*) exploit first-time visitors. Some hospitals now sell OPD tickets online, but a ticket alone doesn't tell a patient **when** to arrive, doesn't separate **urgent** cases, and doesn't reach the **feature-phone users** who make up a large share of rural patients.

## What QueueLess BD adds

| | |
|---|---|
| **Pre-registration before travelling** | Book by smartphone web app, USSD (feature phones) or a QR kiosk at the gate, using a mobile number or DGHS Health ID |
| **Explained Bangla triage** | The patient describes the problem in their own words. The app shows the detected symptoms, any warning signs, the suggested department, the reason and how certain the routing is. Certainty describes the routing, never whether it is safe to wait |
| **Emergency priority** | Warning signs (e.g. chest pain with breathlessness, fainting, heavy bleeding) show an emergency instruction, alert triage staff and keep the patient out of the routine queue. Doctors and nurses can override any priority; every override needs a reason and is logged |
| **Travel-aware live token** | When to leave home, when to check in, and an arrival window that moves with real doctor delays. Clear check-in and token-expiry rules |
| **Whole-visit journey** | After the consultation, the same token continues to laboratory, report collection, pharmacy and follow-up queues |
| **Family & caregiver profiles** | One account books for parents, children and grandparents; each gets their own token. Caregiver consent is recorded, and people without NID can use a birth registration or a temporary patient ID |
| **Crowd forecast** | For each department, today or tomorrow: expected crowd, ticket-counter wait and a recommended arrival time, from past queue data. Forecasts never delay urgent care |
| **Hospital-to-hospital referral** | An Upazila Health Complex doctor sends a referral with the clinical summary, sees which higher-level facilities offer the service, and the receiving hospital accepts and books a token. Illustrative pathway, not an automatic official referral arrangement |
| **Hospital map** | Bangla/English directions from the main gate to every department, lab, pharmacy and Emergency, with floor and room |
| **Doctor & admin tools** | Start/complete consultation, mark absent, mark doctor unavailable, priority override with audit trail; live department comparison (waiting, average wait, doctors available), doctor reallocation and an SMS outbox |

## Mockup (Round 1)

Live at **https://queueless-bd-eta.vercel.app/**, or open `index.html` locally. Every screen shares one queue that runs in the browser, so a booking made in the patient app or on the feature phone appears in the doctor and admin views, and every delay or absence recalculates the windows behind it.

1. **Patient app:** family profiles → Bangla symptom check → routing explanation → travel-aware token → lab and pharmacy journey (use *+10 min* to move the hospital clock)
2. **Feature phone:** a USSD simulator (dial `*123#`)
3. **Doctor:** consultation controls, absent, availability, priority override, emergency alerts, audit trail
4. **Hospital admin:** interactive department comparison, doctor reallocation, emergency alerts, SMS outbox, heatmap, forecast
5. **Hospital map:** a simulated government-hospital layout with directions, registration counters and nearby facilities
6. **Referral:** Community Clinic → Upazila → District → Medical College referral, with the receiving hospital's inbox in the admin view

The symptom check in this prototype is plain keyword highlighting on sample data, and SMS messages go to a simulated outbox. The trained Bangla triage model and the real SMS/USSD gateway are built during the official build window, from 11 Dec.

Use the **বাংলা / English** button to switch languages.

### Deploy

Plain HTML/CSS/JS with no build step.

- **Vercel:** import the repo and deploy with the default settings (framework preset: *Other*).
- **GitHub Pages:** Settings → Pages → deploy from branch `main`, folder `/ (root)`.

## Planned architecture (build phase, 11–20 Dec)

- **Frontend:** this web app, made responsive for patients, doctors and admins
- **Backend:** Python FastAPI with PostgreSQL, plus Redis for live queue state and WebSocket updates
- **AI services (built during the window):**
  - Bangla complaint classifier for department routing, with a rule layer for danger signs that always overrides the model
  - Wait-time / ETA prediction from queue history (consult durations, doctor arrival, time of day)
  - No-show risk scoring to release slots to walk-ins
  - Arrival forecasting per department for staffing
- **Channels:** a Bangladeshi SMS gateway API for tokens and alerts, and a USSD session handler (simulated for the demo if a short code isn't approved in time)
- **Integration path:** DGHS Health ID and hospital automation systems

## Tools, APIs and AI use disclosure (rulebook §7.2)

| Tool | Used for |
|---|---|
| Claude (Anthropic) | Helped write this static mockup's HTML/CSS/JS, the README and the pitch materials |
| Google Gemini / Google AI mode | Initial idea exploration |
| Google Fonts (Inter, Hind Siliguri) | Typography |

This list will be updated during the build phase with every AI tool, external API and open-source library used.

## Team: Alu_Vorta

| Name | University | Role |
|---|---|---|
| Meheer Ali Khan (Team Leader) | University of Chittagong | |
| Abu Ruhan Mahamud | University of Chittagong | |

## License

[MIT](LICENSE). The team keeps full ownership of the product (rulebook §7.1).
