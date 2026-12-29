# Aaryans Manomilan mobile application

Native Android/iOS client built with Expo, React Native and TypeScript, using the existing Laravel application and accounts. This is an implemented, build-checked initial release, **not a production-certified completion of every feature in the original brief**. Read [DELIVERY.md](DELIVERY.md) for the exact scope and remaining release work.

## Install and run

Requirements: Node 22.13 or newer supported LTS, npm, the existing PHP 8.2+/Laravel backend, and a device or emulator. iOS simulator/local native builds require macOS and Xcode; EAS can build remotely.

From this directory:

```powershell
npm ci
Copy-Item .env.example .env
# Edit EXPO_PUBLIC_API_URL in .env to your backend's /api URL.
npm start
```

Use `npm run android` or `npm run ios` with the appropriate emulator/simulator. The API URL must be reachable from the device: localhost on a phone refers to the phone. Prefer a staging HTTPS domain. Production builds reject non-HTTPS API base URLs. Restart Metro after changing environment variables.

Do not place secrets in `EXPO_PUBLIC_*` variables. API keys, mail credentials and payment credentials belong on the backend. Tokens use Expo SecureStore; passwords and profile data are not persisted in ordinary local storage. Query data is cached in memory and cleared at logout/session expiry.

## Backend setup

There is no separate backend or database. The mobile routes are loaded by `routes/api.php`, under `/api/v1/mobile`.

Fresh installations use the consolidated `database/migrations` baseline with `php artisan migrate` against an empty database. Existing deployments must retain their original migration history and use a separately reviewed upgrade path. Do not run `migrate:fresh` or apply the fresh baseline over existing tables.

Write **Terms & Conditions content** and **Privacy Policy content** in **Application Management > Application Settings > Terms & Privacy Content**, then **Publish changes**. The plain-text documents are stored in the existing `mobile_revisions.settings` database configuration and displayed in a native, scrollable in-app reader from Create Account and Settings. Paragraphs, line breaks and Unicode text are preserved. Each document supports up to 50,000 characters. No URLs, environment variables or new migration are needed. Saving a draft does not change the live app.

Optional backend support-email default (also editable in Application Settings):

```dotenv
MOBILE_SUPPORT_EMAIL=your-actual-support-address@example.com
```

Publish both policy documents to enable registration consent. Changing the published content resets the registration checkbox so users can review the updated documents. The backend validates acceptance, eligible birth dates, and password confirmation. The age thresholds are 18 for brides and 21 for grooms; these checks are applied to mobile registration and mobile profile creation/editing. This does not replace review of legacy website registration paths or other applicable eligibility requirements.

Existing candidate roles must be active and have the appropriate `user_side_profile` and `matchmaking_suggestions` permissions. Mobile actions use the same view/create/edit/delete permission columns. No role privileges are automatically granted.

Existing photo storage and public asset URLs must resolve correctly from the device. Registration, profile editing and photos use the existing services and storage layout. New profile drafts are saved in the existing profile tables; they are not a second profile store.

## Development checks

```powershell
npm run typecheck
npm run check:ui
npm run check
npm run export
```

From the Laravel root:

```powershell
php artisan route:list --path=api/v1/mobile
```

`npm run export` compiles Android/iOS JavaScript/Hermes bundles into ignored `dist/`; it does not produce a signed installable app.

## Installable builds

`eas.json` includes Android APK preview, Android AAB production, and iOS simulator configurations. Configure your own Expo project/account, confirmed application identifiers, production API URL and store signing credentials before building. The checked-in identifiers are `com.aaryans.manomilan` and can be changed before the first store release.

```powershell
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build --platform android --profile preview
npx eas-cli build --platform android --profile production
npx eas-cli build --platform ios --profile simulator
npx eas-cli build --platform ios --profile production
```

Set `EXPO_PUBLIC_API_URL` in the matching EAS environment. Production iOS builds require an Apple Developer account and provisioning; store publishing requires separate developer accounts and review. No cloud build, signing, deployment or store submission was performed during implementation.

The original artwork is copied unchanged from `public/img/aaryan-manomilan-logo.png` into `assets/logo.png`. It is used for in-app branding, splash configuration and the app icon source. Check its native icon presentation and splash scaling in signed previews before release; no replacement logo was generated.

## Operations

Reports, feedback and deletion requests are stored in `candidate_safety_requests`. Administrators with server access can review them using:

```powershell
php artisan mobile:requests
php artisan mobile:requests --show=123
# After actually handling the request:
php artisan mobile:requests --resolve=123
```

Resolving a request does not itself erase an account. A production release still needs an operational deletion/retention procedure and a responsible reviewer. The app accurately labels this as a pending request, never an immediate deletion.

The existing website has no shortlist UI. The shortlist API and database are shared and server-side, but website UI synchronization remains to be implemented. Mobile profile edits, preferences, interests and event payment status already use the same records as the website.

## Architecture

- `app/`: Expo Router screens; five persistent bottom tabs and protected account routes.
- `src/core/`: API transport, secure session lifecycle, i18next resources.
- `src/ui/`: accessible buttons/fields, light/dark palette, logo animation, cards, skeletons and errors.
- `src/features/`: profile form definitions and reusable match cards.
- `../routes/mobile.php`: versioned API surface reusing candidate controllers.
- `../app/Http/Controllers/Mobile/ToolsController.php`: additive features absent from the website.
- `../app/Http/Middleware/MobileCandidate.php`: active candidate role, module authorization and mobile profile age validation.

API details: [API.md](API.md). Completed features and release gaps: [DELIVERY.md](DELIVERY.md).

Version/eligibility references consulted: [Expo SDK documentation](https://docs.expo.dev/versions/latest/) and [India Code, Hindu Marriage Act, section 5](https://www.indiacode.nic.in/bitstream/123456789/1560/1/A1955-25Eng.pdf#page=7). The current shared workspace uses Expo 58. See DELIVERY.md for validation coverage.

Development-only candidate accounts can be created with `php artisan mobile:demo-accounts --create` from the Laravel root. This command refuses production, refuses existing login identifiers, preserves existing users, creates clearly named Bride/Groom demo profiles with Pending verification, checks candidate access, and prints generated passwords once. It never retrieves or resets an existing user's password.
