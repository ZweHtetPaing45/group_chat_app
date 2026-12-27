# Mobile applications

The Commons Android and iOS clients share the existing backend and MySQL database. The Expo workspace uses React Native, Expo Router, Axios, Socket.IO and SecureStore. The default API origin is the current production web origin. Set `EXPO_PUBLIC_API_URL` to a different HTTPS origin for another deployment. Development also accepts localhost and Android emulator `10.0.2.2` over HTTP.

## Authentication and notifications

Native login uses rotating refresh secrets in the OS keychain and short-lived access tokens in memory. Browser authentication continues to use HttpOnly cookies. Changing a password revokes all sessions and signs the user out on every device. Administrators can reset passwords through the existing user management interface.

Push is opt-in per installation in Account settings. The server stores encrypted Expo push tokens associated with active sessions, queues deliveries transactionally, checks foreground presence, and removes invalid tokens on provider receipts. Notifications contain a generic message to avoid exposing chat content on a lock screen. Delivery is best effort and may be delayed or duplicated by the push provider. A physical device and a signed development or release build are required for end-to-end push verification.

## Expo and push setup

1. Sign in to the intended Expo account and initialize the project from `mobile` with `npx eas-cli init`. Use the resulting project ID as `EXPO_PUBLIC_EAS_PROJECT_ID` in the EAS build environment. This is a public identifier.
2. For Android, configure an FCM v1 service account in EAS credentials and add the Firebase Android application with package `com.zwehtetpaing.commonschat`. Supply its `google-services.json` using the EAS file environment variable `GOOGLE_SERVICES_JSON`. Keep service account keys private.
3. For iOS, configure the Apple Developer team, signing certificate, provisioning profile and APNs key through EAS credentials. The bundle identifier is `com.zwehtetpaing.commonschat`. Apple distribution requires an active Apple Developer Program membership.
4. Optionally set `EXPO_ACCESS_TOKEN` on the backend to enable enhanced push security. Keep it in the hosting secret manager. Enable the same protection in the Expo project. The server never sends it to clients.
5. Build a new native binary after changing credentials or project configuration. Install it on physical devices, sign in, enable push and grant notification permission. Test from a different account while the app is in the background. Expo Go does not support Android remote push in SDK 54.

## Build and install

From the repository root run `npm ci`, `npm run typecheck -w mobile` and `npm test`. For development run `npm run start -w mobile`. A development build can be installed with `npx expo run:android` from `mobile` with Android Studio, the required SDK/NDK and Java 21 installed. iOS local builds require macOS and Xcode.

With an Expo project and credentials configured, run from `mobile`:

```sh
npx eas-cli build --platform android --profile preview
npx eas-cli build --platform android --profile production
npx eas-cli build --platform ios --profile production
```

The preview profile produces an APK for sideloading. Production Android produces an AAB for Google Play. Production iOS produces a signed IPA for App Store Connect when credentials are available. Store publication requires separate submission and review. Review the Expo plan limits before starting cloud builds.

For a local signed Android build, generate a release keystore and supply `COMMONS_KEYSTORE_FILE`, `COMMONS_KEYSTORE_PASSWORD`, `COMMONS_KEY_ALIAS` and `COMMONS_KEY_PASSWORD` through a secure local environment. From `mobile`, run `npx expo prebuild --platform android`, then from `mobile/android` run `gradlew :app:assembleRelease :app:bundleRelease -I ../scripts/release-signing.gradle` on Windows or `./gradlew` on Unix. Keep the keystore and passwords backed up securely. Never commit them. The Gradle init script refuses to sign without these variables.

## Operations

The `202612270005_mobile_push` migration adds tables without changing existing messages or accounts. Apply it through the existing pre-deploy migration step. A single backend replica is required by the existing in-memory Socket.IO presence design. Push delivery retries are bounded and may be affected by hosting sleep or service limits. Rotating `JWT_SECRET` invalidates sessions and makes previously encrypted push tokens unreadable, so users must sign in and enable push again.

References

- [Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/)
- [Expo push delivery](https://docs.expo.dev/push-notifications/sending-notifications/)
- [EAS pricing](https://expo.dev/pricing)
- [Apple Developer Program](https://developer.apple.com/programs/)
