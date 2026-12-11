# JobAdGen — Microsoft Store Metadata (EN)

> All user-visible store copy is English. Product name: **JobAdGen**. Publisher: **LxStudio**.

## Identity

| Field | Value |
|---|---|
| Product name | JobAdGen — Job ads and interview packs from a short brief |
| Publisher | LxStudio |
| Category | Productivity |
| Age rating | Everyone (E) — no adult content, no data collection beyond local processing |
| Primary language | English (United States) |
| Price tier | Free with optional one-time Pro upgrade ($16 one-time) via Paddle (out-of-band) |

## PWABuilder inputs

| Field | Value |
|---|---|
| App URL | https://lm203688.github.io/jobadgen-lx/ |
| Web manifest URL | https://lm203688.github.io/jobadgen-lx/manifest.webmanifest |
| Package name | com.lxstudio.jobadgen |
| Publisher display name | LxStudio |
| Support URL | https://lm203688.github.io/jobadgen-lx/ |

## Short description (46 chars, limit 100)

> Job ads and interview packs from a short brief

## Long description

Fill a short brief, generate platform-ready job descriptions and an interview pack with your own key, then edit and export everything locally. No servers, no accounts, no telemetry.

**Everything is stored on your device.** No servers, no accounts, no telemetry. AI features use your own key (Google Gemini); requests go directly from your app to that provider — we are not in the middle.

**Free** — no account, no sign-up:
- 1 job ad per month
- up to 20 AI generations per month

**Pro (one-time, via Paddle)**: Everything in Free, no monthly limits ($16 once).

**FAQ**

- **Does it host or post my job for me?** No. v1 produces platform-ready descriptions and an interview pack. You paste them into LinkedIn, Indeed or your own careers page yourself; it does not integrate with any ATS.
- **Where is my job ad stored?** On your device in IndexedDB. Nothing is uploaded to us; AI sends only the current brief from your browser to your provider.
- **Does it use AI?** Optionally — the package generator uses your own Gemini key. Requests go directly from your browser to Google; we are not in the middle.
- **What does Pro cost?** $16 one-time, no subscription.

## Keywords (8)

job ad, job description, job posting, interview, recruiting, hr, employer, hiring

## Screenshots (1920×1080, English captions — CAPTURE ON A REAL DEVICE BEFORE SUBMITTING)

| File | Caption |
|---|---|
| `screenshots/01-shot1.png` | One short brief: role, salary band, responsibilities, requirements, highlights |
| `screenshots/02-shot2.png` | Platform-ready job descriptions from your own key (LinkedIn, Indeed, company page) |
| `screenshots/03-shot3.png` | Interview pack: questions, scoring criteria and a process timeline |
| `screenshots/04-shot4.png` | Edit every variant locally before you post |
| `screenshots/05-shot5.png` | Export a Markdown package plus ICS interview reminders |

## Icons

- 44×44 (store), 50×50, 120×120, 192×192, 512×512 (repo `icons/`, all generated at assembly).
- Design: product icon glyph, no text.

## Legal / privacy URLs (live)

- Privacy policy: https://lm203688.github.io/jobadgen-lx/pages/privacy.html
- Terms of service: https://lm203688.github.io/jobadgen-lx/pages/terms.html
- Refund policy: https://lm203688.github.io/jobadgen-lx/pages/refund.html

## Release notes

v1.0.0 initial release.

## Open item — out-of-band Paddle (O3)

The Pro upgrade is purchased through **Paddle** (out-of-band checkout), not Microsoft IAP. This path is validated live on PicPress Pro and TextLoom (both MSIX + out-of-band Paddle). If certification flags in-app payments, submit the free-tier store build and keep the PWA (with Paddle Pro) as the full version.
