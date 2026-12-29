# Mobile API v1

Base: `EXPO_PUBLIC_API_URL` ends in `/api`; append `/v1/mobile`. Send `Accept: application/json`. Authenticated routes require `Authorization: Bearer <existing-api-token>`. This reuses `App\Support\ApiToken` and `api_token_sessions`; it does not introduce JWT or another identity store.

Most existing controllers return `{ "success": true, "data": ... }`. Tools return `{ "data": ... }`, `{ "success": true }`, or HTTP 204 on deletion. Validation failures return HTTP 422 with `message` and field-keyed `errors`. HTTP 401 expires the client session; HTTP 403 can include `password_change_required: true`. HTTP 409 represents a duplicate interest or invalid withdrawal state. HTTP 429 is rate limiting.

## Public

| Method | Path | Body / result |
|---|---|---|
| GET | `/capabilities` | `data`: supported feature flags and configured policy/support links |
| POST | `/login` | `username` (existing mobile username or email), `password`; returns `token`, Unix `expires_at`, `user` |
| POST | `/register` | `name`, `email`, `phone` (10 digits), `gender` (`bride`/`groom`), ISO `birth_date`, `password`, `password_confirmation`, `terms_accepted: true` |

Login and registration are limited to 5 requests/minute. Existing administrator credentials are not accepted by the mobile UI; private mobile routes require an active candidate role even if a caller supplies an administrator token.

## Profile and preferences

| Method | Path | Contract |
|---|---|---|
| GET | `/dashboard` | `data.user`, `data.profile`, `data.stats`, `data.completion`, recent notifications |
| GET | `/profile` | `data.user`, nullable `data.profile`; own profile includes editable `details` |
| POST | `/profile` | Initial `full_name`, `gender`, `birth_date`, optional `email` |
| PUT | `/profile` | Partial existing candidate fields; see `UpdateProfileRequest` and `src/features/profile/fields.ts` |
| POST | `/profile/photo` | Multipart `photo`, JPEG/PNG/WebP/GIF/BMP/AVIF/HEIC/HEIF image, max 5 MB |
| DELETE | `/profile/photo` | Remove own main photo |
| POST | `/profile/introduction` | Private intro video in MP4/MOV/WebM/M4V/3GP/AVI/MKV/MPEG/OGV, max 30 MB |
| GET | `/profile/introduction?play=1` | Stream the authenticated candidate's intro video |
| DELETE | `/profile/introduction` | Remove own intro video |
| POST | `/profile/body-photos` | Multipart `full_body_photo`, `half_body_photo`, and/or `selfie_photo`; images max 5 MB each |
| DELETE | `/profile/body-photos/{field}` | Remove one own body photo |
| POST | `/profile/additional-photos` | Multipart `photos[]`; maximum four stored gallery items. Images max 5 MB; MP4/MOV/WebM/M4V/3GP/AVI/MKV/MPEG/OGV videos max 30 MB |
| DELETE | `/profile/additional-photos/{index}` | Zero-based own gallery item index |
| PUT | `/profile/additional-photos/order` | `order`: permutation of all existing zero-based gallery indices; cannot supply paths or another owner's profile |
| GET | `/preferences` | `data.preference` |
| PUT | `/preferences` | Existing preference fields: age/height ranges, religion/community, education, profession, income, location, family and other expectations |

The wizard first creates the base profile, then saves supported details. If a later save fails, the created profile remains resumable. Empty optional strings are sent as null; some legacy service fields preserve their previous value on null, so clearing those fields needs further backend work.

## Discovery and relationships

| Method | Path | Contract |
|---|---|---|
| GET | `/matches` | `data.matches[]`, `data.pagination`; `page`, `per_page` 6–48 |
| GET | `/matches/{id}` | `data.profile`; records the view |
| GET | `/recently-viewed` | `data.matches[]`, pagination; visits scoped to authenticated user |
| GET | `/shortlists` | `data.matches[]`, pagination; 12/page |
| PUT | `/shortlists/{profileId}` | Idempotently shortlist active profile; unique user/profile constraint |
| DELETE | `/shortlists/{profileId}` | Remove only this user's shortlist |
| GET | `/saved-searches` | `data[]` containing `id`, `name`, `filters` |
| POST | `/saved-searches` | `name`, allowlisted string-valued `filters`; max 30 saved searches/user |
| DELETE | `/saved-searches/{id}` | Delete only an owned search |
| GET | `/interests/received` | `data.interests[]`, `pagination`, `counts`; optional `status` |
| GET | `/interests/sent` | Same envelope for sent interests |
| GET | `/interests` | `status=accepted/pending/declined`; combines own sent and received requests, each labeled with `direction` |
| GET | `/interests/unread-count` | `data.unread_count` is pending received interests |
| POST | `/interests` | `to_profile_id`; existing active-profile/opposite-profile rules and duplicate checks |
| POST | `/interests/{id}/respond` | `status: accepted` or `declined`; recipient ownership enforced |
| DELETE | `/interests/{id}` | Withdraw owned pending request; accepted/declined requests return 409 |

Match filters: `q`, `age_min`, `age_max`, `height_min`, `height_max`, `city`, `state`, `country`, `religion`, `caste`, `mother_tongue`, `education`, `profession`, `marital_status`, `verified=1`, `with_photo=1`. Sort: `best_match`, `newest`, `age_asc`, `age_desc`. Use `include_filters=0` when option catalogs are unnecessary. Mobile free-text search does not search phone/email columns.

Mobile match/interest/shortlist serialization uses `MobilePublicProfile` to omit exact addresses, contact details, reference contacts, medical fields, identity documents and the unfiltered `details` object. This is a mobile response contract; it does not retrofit fine-grained privacy into every legacy website endpoint or public storage file. Existing compatibility percentages remain in some legacy controller envelopes, but the app never displays them; only explanatory reasons and real verification flags are shown.

## Notifications, payments and support

| Method | Path | Contract |
|---|---|---|
| POST | /matches/{id}/like | Public like, independent of private shortlists |
| DELETE | /notifications/{id} | Dismiss an owned notification |
| GET | `/notifications` | Paginated `data.notifications[]`, `unread_count`; `filter=all/unread/read` supported |
| GET | `/notifications/unread-count` | All mobile notification types included |
| POST | `/notifications/read-all` | Marks this user's unread notifications read |
| POST | `/notifications/{id}/read` | Owned notification only |
| GET | `/event-payments` | Existing own Melava `data.registrations[]`; backend-confirmed `payment_status` |
| POST | `/safety-requests` | `type: report/feedback/deletion`, `message` (5–3000 characters), optional `profile_id`; deletion also requires correct `password`; returns request ID and `pending` |

Private routes are limited to 120 requests/minute; sending interest is additionally limited to 20/minute and safety requests to 5/minute.

Two existing endpoints remain outside the versioned prefix:

- `PUT /api/change-password`: `current_password`, `new_password`, `new_password_confirmation`. Accounts with `is_password_changed: false` must finish this step before opening candidate screens; the app routes them to password setup and refreshes the persisted session after success.
- `POST /api/logout`: revokes the bearer session. Both remain accessible to accounts that must change their initial password.

No endpoints claim OTP, paid subscriptions, contact unlocking, photo-visibility enforcement, or immediate account erasure. The capabilities response explicitly reports unsupported optional services.
