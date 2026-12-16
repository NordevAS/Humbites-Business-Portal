# BED integration gaps

This inventory tracks incomplete contracts between FED-Business and BED.
Owner API calls use `BED_API_URL` even when the customer-facing showcase is
enabled. Items marked as implemented in BED PR #218 remain unavailable to a
running local or deployed backend until that branch is integrated and BED is
restarted/redeployed.

## Required before the business dashboard can be used end to end

| Dashboard need | Frontend request / expected contract | Current BED state |
| --- | --- | --- |
| Owner sign-in | `GET /v1/auth/csrf`, then `POST /v1/auth/login`; session verification at `GET /v1/auth/login-success` | Session CSRF and profile response are implemented in BED PR #218. |
| Dashboard summary | `GET /v1/me/businesses/:businessId/foodtrucks/:foodtruckId/overview` | Implemented; returns zero counts until BED booking persistence is implemented. |
| Booking settings | `GET` and `PATCH /v1/me/businesses/:businessId/foodtrucks/:foodtruckId/booking-settings` | Implemented and persisted per foodtruck. |
| Schedule | `PUT .../booking-settings/schedule` and `POST .../schedule-preview` | Implemented; preview currently has no persisted bookings to show as reservations or conflicts. |
| Menu read and assignment | `GET .../menu`, `GET .../menu-options`, and category CRUD at `.../menu-categories` | Implemented in BED PR #218. Menu writes now accept `enabled` and `allergenIds`; categories are scoped to the business. |
| Booking inbox and decisions | `GET .../bookings` with `page`, `limit`, `status`, `q`; booking detail and `POST .../:bookingId/{accept,decline,cancel}` | Routes exist, but list returns an empty stub and detail/decision controllers return placeholder data. Pagination and search are not implemented. |
| Truck images | `GET/POST .../media/businesses/:businessId/foodtrucks/:foodtruckId/images`, plus delete and upload completion paths | BED has an authenticated upload route under `/me/businesses/.../foodtrucks/.../images`, but not the media API contract used by FED-Business (list, delete, menu-image upload, completion response and same-origin upload URL). |
| Payments | `GET /v1/payments/config`, `GET /v1/payments/bookings/:id`, and capture/cancel/refund actions | No payment routes are mounted in BED. |

The existing truck list route at `GET /v1/me/businesses/:businessId/foodtrucks`
and public `GET /v1/foodtrucks` return legacy Sequelize records. FED-Business can
read IDs and names for selection, but the dashboard editors need stable DTOs for
menus, booking settings, schedules, images, bookings and payment state.

## Shared public catalogue requirements

BED's `GET /v1/foodtrucks?page=&limit=` and
`GET /v1/foodtrucks/slug/:foodtruckSlug` currently return the legacy truck
record. It has name, slug, address, city/state, coordinates and image URL, but
does not include the FED catalogue contract: menu items with integer minor-unit
prices, cuisine/tags, service area, fixed rental fee, booking capacity/settings,
availability, or image metadata. FED now maps the fields that exist and marks
trucks without booking settings as unavailable for booking; it does not invent
prices or menus. BED needs to expose the complete catalogue and booking DTOs for
customer browsing and booking to work.

The customer frontend also calls:

- `POST /v1/foodtrucks/search` for server-side catalogue search; this route is
  absent. Basic local filtering can use the public list response.
- `POST /v1/bookings/quote`; the route currently returns a zero-valued USD
  placeholder instead of a server-validated quote.
- `POST /v1/bookings`; the route currently returns a temporary ID and echoes
  request input instead of persisting a booking and issuing guest access.
- `GET/POST /v1/bookings/:bookingId`, `/cancel`, and booking-payment operations;
  the available guest routes do not implement the FED request, private receipt,
  idempotency, access-token, conflict-checking or payment contracts.

## Configuration and security

- Keep `BED_API_URL` as the backend origin without `/v1`; it is server-only in
  both website repositories. FED-Business also requires `SHOWCASE_MODE=false`
  to select the BED proxy.
- The website BFFs make same-origin browser requests and forward BED calls from
  their servers. Configure session cookie behavior and the trusted frontend
  origins for the deployed topology. BED currently hard-codes CORS to
  `http://localhost:3001`; the browser must not call BED directly with session
  credentials.
- The website server routes may use a secret Mapbox token only on the server.
  The browser map uses a public `pk.` token. If Mapbox server operations are
  moved into BED, expose narrowly scoped Mapbox proxy routes there and keep the
  secret in BED's environment.

## Business members and ownership

The matching BED branch implements membership management under
`/v1/me/businesses/:businessId/members`. GET includes active members and, for
owners, pending invitations. Members with limited access see only people
who share at least one active truck with them, and only the shared truck IDs.
Only owners receive `canEditAccess: true`.
POST sends an invitation. PATCH and DELETE use the user ID for a membership
or an ID prefixed with `i` for a pending invitation. A null `foodtruckIds`
includes future trucks. A nonempty list limits access to those trucks.

The recipient opens the emailed link within seven days and signs in with
the invited address. Dashboard keeps the token in tab storage across sign-in
and registration. It checks the signed-in account through
`POST /v1/me/invitations/check` before offering acceptance. BED checks the
account again at `POST /v1/me/invitations/accept` when
the recipient confirms. Configure SMTP and `PARTNER_PORTAL_ORIGIN` in BED.
Deploy the BED check endpoint before updating Dashboard.
