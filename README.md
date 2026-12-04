# QueueLess BD

**Bangla symptom triage, live OPD tokens and feature-phone booking for Bangladeshi public hospitals.**

Aethermind 2026 National Innovation Challenge · Category 2.2 Medical & Healthcare · UN SDG Target 3.8

> **Round 1 status:** This repository contains only the **static frontend mockup** and documentation, as required by the Aethermind 2026 rulebook (§3.2, §5.3). There is no backend, database, API integration or AI/ML code here. All triage results, queues and dashboard numbers in the mockup are scripted sample data. Backend, database and AI work starts on **11 December 2026, 12:00 PM**, during the official build window.

## The problem

Patients at public hospitals such as Dhaka Medical College Hospital and Chittagong Medical College Hospital queue at a ticket counter, then queue again outside the department, often for hours. Critical patients stand in the same line as routine follow-ups, and brokers (*dalals*) exploit first-time visitors. Some hospitals now sell OPD tickets online, but a ticket alone doesn't tell a patient **when** to arrive, doesn't separate **urgent** cases, and doesn't reach the **feature-phone users** who make up a large share of rural patients.

## What QueueLess BD adds

| | |
|---|---|
| **Multi-channel booking** | Smartphone web app, USSD menu for feature phones, or a QR kiosk at the hospital gate, using a mobile number or DGHS Health ID |
| **Bangla triage and routing** | 3–4 questions in Bangla route the patient to the right department and send danger signs straight to Emergency. Routing help, not diagnosis |
| **Live ETA tokens** | A 15-minute arrival window that recalculates when doctors run late, with an SMS when 5 patients are ahead |
| **Doctor view** | Pre-screened chief complaint and triage notes for each patient, plus arrival status |
| **Admin control room** | Department-by-hour crowding, no-show recovery and doctor reallocation suggestions |

## Mockup (Round 1)

Open `index.html` in a browser, or see the deployed link in the submission. It has four views:

1. **Patient app:** booking → Bangla symptom check → department routing → live token (try *Simulate doctor delay*)
2. **Feature phone:** a USSD simulator (dial `*123#`)
3. **Doctor:** today's queue with pre-screened complaints
4. **Hospital admin:** heatmap, suggested actions, tomorrow's forecast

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
