# Delivery status

## Implemented

- Separate native Expo/TypeScript app; existing Laravel/database/account integration.
- Original Aaryans Manomilan artwork, existing maroon/cream/gold palette, system light/dark mode, animated in-app logo, native splash configuration, reusable touch controls and skeleton loading.
- Wedding welcome screen; persistent login in SecureStore, server logout, expiry handling and password-change screen.
- Existing email/mobile-username password login and eligible Bride/Groom account registration with terms acceptance.
- Multi-step profile editor, preview, and server-persisted save/continue-later; personal, education/career, family, location and birth details supported by the existing service.
- Dashboard with real profile completion, recommendations, recently joined and verified profiles, and notification count.
- List/grid discovery, debounced search, supported advanced filters, active filter removal, sorting, saved searches, pull-to-refresh and paginated loading.
- Match details, swipeable gallery and full-screen photo display, real verification indicators, recommendation explanations, ID sharing and report submission.
- Sent/received interests, combined accepted/pending/declined views, accept/decline, pending withdrawal and duplicate prevention.
- Database-backed shortlists and recently viewed profiles.
- Existing partner-preference editing.
- Main/gallery photo upload, native crop, JPEG re-encoding/resizing, removal, replacement of main photo, gallery reordering.
- Notification list/counts, mark read/all read and relevant in-app navigation.
- Existing event registration/payment status; never marks an unverified payment paid.
- Settings, core English/Marathi/Hindi navigation translations, feedback/report/deletion requests, server-side request review command.
- Candidate/module permission enforcement, mobile age checks, safe mobile public-profile field allowlist, rate limits, ownership checks, HTTPS production API requirement.
- APK/AAB/iOS EAS build profiles, API reference and environment/setup instructions.

## Not complete / release dependencies

This is not ready for an unqualified production launch. The original brief is larger than the existing service's supported feature set.

| Area | Current state / next requirement |
|---|---|
| OTP / recovery | No active OTP API or configured delivery provider. Forgot-password guidance uses administrator support. Email reset/OTP verification/countdowns remain unimplemented. The existing password broker configuration and legacy reset-table naming also need reconciliation. |
| Push | Expo opt-in and Laravel delivery are implemented. Configure EXPO_PUBLIC_EAS_PROJECT_ID, Android GOOGLE_SERVICES_JSON, FCM and APNs credentials in EAS. Build a native client, enable push in Notifications and run Laravel schedule:run every minute. |
| Membership | Existing payments are event/payment-screenshot verification, not a subscription gateway. No invented premium plans or purchase buttons. Subscription billing, purchases, renewal and receipts require an actual product/gateway/store billing design. |
| Safety/privacy | Reporting works; blocking, profile/photo/contact visibility controls, online presence and full deactivation are not implemented. Existing public photo storage and website APIs need a coordinated privacy implementation before promising cross-client privacy. |
| Account deletion | Password-confirmed request and operator review command work. Automatic erasure, retention policy, administrator deletion workflow and reviewer service-level commitments remain required. |
| Shortlists on website | Server data is shared. There was no existing website shortlist module; a website screen still needs to consume these APIs. |
| Localization | i18next with persistent language selection covers core navigation/actions/onboarding. Much of the detailed form/help text and backend validation remains English and needs complete Marathi/Hindi translation and review. |
| Profile schema gaps | Structured diet/smoking/drinking, some horoscope details and several requested partner fields do not exist in the current candidate form contract. No silent fake persistence. Some legacy null assignments cannot clear a previous optional value. |
| Discovery | No location permission is requested. Daily-curated feeds, privacy-aware activity filtering, full income/horoscope filtering, nearby feeds, similar profiles and a normalized compatibility breakdown remain to implement. |
| Additional pages | Dedicated native FAQs, full legal document rendering, success-story browsing and verification document upload/review screens are not implemented. Policy/support links require configuration. |
| Offline | In-memory cache and retries work. No persistent offline profile database or queued offline mutations. |
| Device QA | Compilation is verified; real Android/iOS interaction, keyboard/accessibility/layout, low-network and image-upload testing remain required. No connected device or production candidate account was used. |
| Release | Apply the additive migration, configure URLs, review source artwork icon/splash scaling, set confirmed app identifiers, configure EAS/signing, produce signed previews, complete store privacy disclosures and device acceptance tests. |

## Verification

During implementation, the original Expo 54 dependency set passed these checks:

- `npm run typecheck` passed.
- `npm run check` passed (Expo native dependency compatibility).
- Android and iOS Hermes bundle export passed.
- Mobile backend tests cover existing-account login, registration, token revocation, authentication, module permissions, inactive roles, shortlist idempotency/ownership, saved-search ownership, withdrawal authorization/state, age/consent rejection, deletion-request password checks and safe public serialization.

The full backend suite passed independently: **19 tests, 83 assertions**, including the three existing website shell regression tests. All ran against isolated in-memory SQLite configuration.

Follow-up fixes on the current Expo 58 workspace: corrected branding to **Aaryans Manomilan**, removed six explicit whitespace text nodes outside native Text components, added `npm run check:ui`, and updated configuration/icon/footer types for the installed native libraries. Both TypeScript and the JSX text check pass. Two dedicated local demo candidate accounts were created without changing existing users; login, profile and matches requests returned HTTP 200 for both. The Expo CLI warns that this machine's Node 22.12 is older than its supported minimum of 22.13; update Node before relying on release builds.

Those automated checks do not establish all production business flows, native UI behavior or live external integrations.

The follow-up `npm run export` also completed successfully for Android and iOS on the current Expo 58 dependency set. This is bundle compilation, not signed builds or on-device UI verification.

## Backend files added/modified for this implementation

Added:

- `routes/mobile.php`
- `config/mobile.php`
- `app/Http/Middleware/MobileCandidate.php`
- `app/Http/Middleware/MobileRegistration.php`
- `app/Http/Controllers/Mobile/ToolsController.php`
- `app/Support/MobilePublicProfile.php`
- `app/Console/Commands/MobileRequests.php`
- `app/Console/Commands/MobileDemoAccounts.php`
- `database/migrations/` (consolidated fresh-install baseline)

Modified:

- `routes/api.php`: load mobile routes.
- `app/Http/Controllers/Candidate/CandidateController.php`: mobile-only allowlisted public profile serialization.
- `app/Http/Controllers/Candidate/MatchController.php`: additional supported filters, mobile age/private-search restrictions, refresh view timestamps.
- `app/Http/Controllers/Candidate/InterestController.php`: serialize duplicate-interest checks by sender inside the existing request transaction.
- `app/Http/Controllers/Candidate/NotificationController.php`: mobile counts/read-all include interest notifications, preserving the website behavior.
- `app/Http/Requests/Candidate/UpdateProfileRequest.php`: validate country/state/city fields already handled by the profile service.

No existing tables were dropped, no production data was reset, and no existing user files were removed. The sibling `../mobile_app` package-only directory was left untouched.

## Super Admin application controls

Super Admin > Application Management (/admin/application-management) stores immutable published snapshots. Edit a draft, preview a candidate under Access, then Save and publish. History restores a revision into the draft. Suspension takes effect immediately. Role configuration and assignment use the existing Roles, Permissions and User access tabs. New candidate roles must have candidate portal permissions. User overrides cannot grant access outside the existing portal security boundary.

Deploy the mobile revisions and candidate role portal migrations before the server code. The initial mobile client with the configuration provider must be installed once. Theme and permission changes thereafter use a single conditional request with a 15-second maximum hold. Run behind a concurrent HTTP server with sufficient workers and a shared cache across hosts. Single-worker PHP development servers can queue normal requests. Use HTTPS for release builds. The app does not grant access from an offline permission snapshot.

The catalog in app/Support/MobilePolicy.php defines supported controls. Native icons, routes, new functionality and new data sources require a release. The admin dashboard is not a general screen builder. Physical-device navigation, offline recovery, visual parity and concurrency at production scale still require acceptance testing.
