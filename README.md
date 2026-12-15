# MyClndr

MyClndr is a calm, personal calendar and day planner for organizing your **day, week, month, and year**.  
It is being built as a **local-first web app + installable PWA** (free to host on Vercel), with reminders and voice (text-to-speech) planned in upcoming milestones.

> UI reference note: TickTick is used only as a structure/usability reference. MyClndr has its own calm, minimal, personal-planner vibe and is not a copy.

## Status

**Milestone 5.1 (complete):** planning polish (recurrence end controls + daily to-do upgrades).

- [x] Milestone 0: scaffold + app shell + deploy-ready setup
- [x] Milestone 1: local-first data model + event CRUD + settings persistence
- [x] Milestone 2: reminders + notifications + voice (TTS)
- [x] Milestone 3: PWA manifest/service worker + install prompt + UX polish
- [x] Milestone 4: recurring reminder rescheduling, backup/export-import, PWA icons/update flow, accessibility polish
- [ ] Phase 5: optional sync/accounts and NIST-PQC-capable service integrations

## MVP direction

- Personal (single-user) schedule tracking and management
- Views: **My Day / Day / Week / Month / Year**
- Appointment/event CRUD (local-first)
- Reminders and browser notifications (planned)
- Voice output (TTS) for schedule summaries/reminders (planned)
- Installable PWA + live web deployment on Vercel

## Tech stack

- React + Vite + TypeScript
- Tailwind CSS
- React Router
- date-fns
- Dexie (IndexedDB) for local-first storage
- Vercel (hosting)

## Local development

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` - start local dev server
- `npm run build` - type-check and build for production
- `npm run preview` - preview production build locally
- `npm run lint` - run oxlint
- `npm run typecheck` - run TypeScript project checks

## Deploy (Vercel)

1. Push this repo to GitHub (`myclndr`).
2. Import the repo in Vercel.
3. Use the Vite preset:
   - **Build command:** `npm run build`
   - **Output directory:** `dist`
4. Deploy (HTTPS is provided by Vercel).

`vercel.json` is included for SPA route rewrites.

## Security baseline (NIST PQC-first)

MyClndr follows a **NIST PQC-first** security policy:

- Use **NIST-approved PQC standards only** (no custom/in-house crypto):
  - **FIPS 203 (ML-KEM)** for key establishment/KEM
  - **FIPS 204 (ML-DSA)** for digital signatures
  - **FIPS 205 (SLH-DSA)** for stateless hash-based signatures
- **No legacy/weak cryptography** (e.g., TLS 1.0/1.1, RSA-1024, SHA-1/MD5, DES/3DES, RC4, weak cipher suites).
- Use **NIST-approved modern symmetric/hash crypto** where appropriate (e.g., AES-256-GCM, SHA-256/384) via vetted platform/library implementations.
- **No custom cryptography implementations.**

### MVP application notes

- **Transport:** HTTPS-only (Vercel) with modern TLS (TLS 1.3) via platform/browser stack. Prefer NIST PQC/hybrid-PQC TLS where supported by the platform/client.
- **Data (MVP):** local-first on-device storage. If local encryption is added, use vetted Web Crypto (e.g., AES-256-GCM) and strong key derivation (no custom crypto).
- **Privacy:** personal schedule data stays on the device in MVP; voice/TTS is handled locally in-browser where possible.
- **Supply chain:** locked dependencies, dependency audits/updates, and trusted hosting.


## License

TBD (personal project).
