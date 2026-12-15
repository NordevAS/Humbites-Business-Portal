# Humbites Business Dashboard

This repository contains the business dashboard for managing food trucks,
incoming booking requests, schedules, menus, images, and business settings. The
root URL opens `/login` for visitors and `/portal` for signed-in partners. New partners use `/register`. Existing UUID bookmarks redirect to `/portal/<business>/<truck>`. Customer facing catalogue, profile,
booking, receipt, and payment pages are not part of this application.

Set `BED_API_URL` to the BED origin without `/v1`. Owner dashboard requests
always use BED and require the owner's real email and password, even when
`SHOWCASE_MODE=true` enables the isolated customer-facing preview. Credentials
stay server-side and the proxy forwards only explicitly allowlisted operations.

BED endpoints needed by the dashboard that are absent or incomplete are listed
in [BED-INTEGRATION-GAPS.md](./BED-INTEGRATION-GAPS.md). No backend code is
changed in this repository.

## Development

The project uses Node 22.13+ and pnpm 11.25.

```sh
pnpm install
pnpm dev
```

Useful checks:

```sh
pnpm typecheck
pnpm lint
pnpm test
```

## Project map

- `app/portal/`: business dashboard route.
- `features/owner/`: dashboard, schedule, menu, image, and settings workflows.
- `lib/booking/`: API client, shared types, and payment state handling.
- `lib/showcase/`: isolated demo data and handlers used by the current preview.
- `db/` and `drizzle/`: database schema and migration.

Keep credentials out of source and public assets. Money is represented in
integer øre. Preserve server-side validation and the dashboard's unsaved-change
and stale-response protections when changing API integrations.

### Sanntidsvarsler i Meldinger
Varsler og ulest-teller gjelder valgt bedrift. Lest er felles for bedriften. Lyd og nettleservarsler er valgfrie. Push aktiveres per bedrift og nettleser i 30 dager. Backend må ha CHAT_SOCKET_URL og VAPID-nøkler konfigurert. Server /chat-worker.js som JavaScript fra roten uten innloggingskrav.

Meldinger deles på tvers av matvogner i bedriften. Aktive og lukkede samtaler vises separat. Bedriften kan fjerne lukkede samtaler fra sin egen innboks. Tidligere fjernede meldinger forblir skjult for bedriften når kunden åpner chatten igjen. Bestillingskort viser dato, gjester, beløp og status.
