# Aaryans Manomilan mobile releases

Open /admin/application-management with a Super Admin account. All pages edit the same workspace. Save a draft before leaving the module. Discard returns to the last published revision. History loads previous snapshots into the editor. Restoring and publishing creates a new revision.

## Release procedure

1. Deploy the Laravel code and run the mobile migrations before enabling the dashboard. Keep session and config requests on HTTPS. Use a shared persistent cache on multiple hosts and keep storage/app/mobile-private outside the public web root.
2. Run Laravel's scheduler every minute, for example with php artisan schedule:work in a supervised process. The mobile-publishing and mobile-push tasks run every minute. The mobile-receipts and mobile-checkout tasks run every five minutes. Check php artisan schedule:list. Scheduled releases use India time and reject stale base versions. Review conflicts in History and rebase before rescheduling.
3. Build and distribute the updated Expo client once for Android and iOS. The release includes native date/time, PDF selection and notification modules. Configure EXPO_PUBLIC_API_URL for the deployment. For push, configure the EAS project ID, FCM and APNs credentials, build a development or release client and opt in from Notifications. Lock-screen messages are generic to protect private content. A tap opens an authorized item. Provider acceptance does not prove a device displayed it.
4. For Razorpay, provision MOBILE_RAZORPAY_KEY and MOBILE_RAZORPAY_SECRET on the server. Clear the configuration cache after credential changes. Test in sandbox before live use. The API creates an INR payment link per response and checks the provider's link ID, amount, paid amount, status, currency and reference. A payment link can also be checked manually by the applicant. For bank transfers use a trusted HTTPS payment page, check the bank statement independently and confirm the transaction reference in the review panel. Never collect card details, passwords, PINs or OTPs through custom fields.
5. In Events & Melava choose Use existing form next to an active Melava or Workshop event. Publish registration link controls the mobile invitation. The public website handles registration and payment. Manage registrations in their original panels. Existing standalone records remain available.
6. Create a form, configure steps in ascending order and reference earlier answers in conditions. Choices use commas. Photos support JPEG, PNG and WebP. Documents are PDF only. The per-file limit is 5 MB. Configure the web server and PHP request limits accordingly. A person can have one submission per form. Edits replace answers on eligible submissions. Each response keeps its submitted field definitions and version.
7. Set an item's publication selector to Publish with release, check the preview in User Access and publish the workspace. The release includes every pending change. A draft or archived item is excluded from the live feed. Use duplicate to prepare an alternate item. Named membership groups are manually assigned in User Access. An empty saved group matches nobody. Empty direct audience filters include everyone. Restriction and Suspension warnings block access for their recipients. To revoke, change to unpublished and publish again.

## Compatibility and recovery

The updated client receives changes through the existing versioned long poll. In-flight clients retain the last in-memory configuration during temporary disconnects and recheck on foreground. Cold starts require an authenticated connection before private content is displayed. Writes require connectivity. The client cannot add new native capabilities, arbitrary code, OS launcher icons or new field types from JSON. Older clients need the updated binary before using new components. Deploy it before enabling mandatory acknowledgement or minimum-version rules.

Use npm run build at the repository root, and npm run typecheck, npm run check:ui and npm run export from mobile-app. Check push delivery and opening a payment link on provisioned devices separately.

## Publish one form or poll

In Dynamic Form Builder, open Configure and use Publish form. It saves and enables just that entry against the published settings. Other workspace edits remain pending. To continue from a saved workspace, open History and load the draft first. Check the audience and India-time window before publishing.

Use Create poll for one required single-choice question. Enter 2 to 20 unique answers separated by commas. Publish poll and use Refresh results to see vote counts and percentages. Duplicate a poll to change the question or choices once voting has started. Each user can vote once. Completed forms and polls disappear for the respondent. Pending payments and event registration status remain available.
