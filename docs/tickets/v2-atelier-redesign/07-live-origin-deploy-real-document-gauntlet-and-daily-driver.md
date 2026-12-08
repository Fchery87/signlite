# 07: Live Cloudflare Pages launch, real-document gauntlet, and 30-day daily-driver start

Spec: [v2-atelier-redesign-and-hardening.md](../../specs/v2-atelier-redesign-and-hardening.md) & [release-acceptance.md](../../release-acceptance.md)
Blocked by: 01, 02, 03, 04, 05, 06
Size: small

## Goal

Close the remaining owner-only acceptance gates after v2 lands: deploy the verified CI artifact to a live HTTPS origin, verify 10 real personal PDFs + 1 real batch, record target-hardware timings, and start the genuine 30-day daily-driver log.

## Done when

- [ ] Owner configures `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_PAGES_PROJECT` (with Cloudflare Git integration disabled so `.github/workflows/deploy.yml` is the sole publisher) and approves the production deployment.
- [ ] Live origin headers (`Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `/sw.js` worker CSP) and exact artifact SHA-256 receipt are verified and recorded in `docs/launch-notes.md`.
- [ ] 10 representative real PDFs (including scanned, rotated, cropped, AcroForm, multilingual, and already digitally signed) plus 1 real multi-document batch are signed end-to-end with DevTools Network open (0 requests) and verified in an external PDF viewer; sanitized outcomes are logged in `docs/release-acceptance.md`.
- [ ] Cold readiness, first-page render, and 10-document batch timings are measured on target hardware and recorded against PRD budgets (`< 300 KiB` initial JS gzip, `< 15 s` batch flatten+zip).
- [ ] First real usage entry and before/after batch timing baseline are recorded in `docs/daily-driver-log.md`.

## Notes

- Per Shipwright Boundary rules, agents do **not** configure credentials, touch Cloudflare Pages production, or fabricate daily-driver entries. This ticket is an explicit human/owner gate supported by agent verification scripts where safe.
