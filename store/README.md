# Sending FlowPulse to the stores

One app, three forms: the installed web app (live at /install), the Android app and the iPhone app. All are `src/app`. Run `npm run store:check` before every submission.

## Before anything can be sent
1. Register the company, then get its free D-U-N-S number. Google requires an organisation account for financial products and services. Our app only gives information, but it is close enough that a personal account is a risk.
2. Ask a solicitor about the UK financial promotion rules, showing them the app and `listing.md`.
3. Register with the ICO, then fill in `OWNER` in `src/app/legal.ts`.
4. Turn on live price checking. A reviewer who sees an empty Signals tab may refuse the app.
5. Choose a permanent web address. Notifications and installed web apps are tied to it.

## Addresses the stores ask for
Privacy: /privacy. Account deletion: /delete-account. Support: /account. All open without signing in.

## Reviewer access (both stores)
Reviewers can't use our authenticator. Make an ordinary member account only for them, with sample reports, and set it up in an authenticator that can show its setup key. Give them the email address, password and setup key in the private review notes, never in this folder. Say: "FlowPulse is an information service. It has no trading, wallet, exchange, advice or payments. Prices, guides, privacy and risk information need no account. Accounts are made by us for existing members, and can be deleted under Account."

## Google Play answers
- Financial features: information only. Read each option on the day, as the list changes.
- Data collected: name, email address, user ID, device ID (notifications), messages to us. Purpose: app functionality, account management. Encrypted in transit: yes. Can be deleted: yes. Not shared for advertising.
- Ads: none. Audience: 18 and over. Not a news app.
- A new personal account must first run a test with 12 people for 14 days in a row. An organisation account need not.

## Apple answers
- App privacy: the same data, linked to the person, not used for tracking. This matches `ios/App/App/PrivacyInfo.xcprivacy`.
- Encryption: only standard HTTPS, already declared.
- Category: Finance (second: Education). iPhone only.
- Nothing is sold in the app, and it doesn't say that memberships can be bought elsewhere. Adding either needs Apple's in-app purchase.

## Android build
The upload key is made once. Do this yourself, keep a copy somewhere safe, and never send it to anyone:
`keytool -genkeypair -v -keystore ~/flowpulse-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000`
Then write `android/key.properties` with storeFile, storePassword, keyAlias and keyPassword. Raise `versionCode` in `android/app/build.gradle` for every upload, then run `npm run cap:sync` and, in `android`, `./gradlew bundleRelease`.
Notifications on Android phones also need a Firebase key added in OneSignal.

## iPhone build
A Mac is needed. GitHub's can be used: Actions > "iPhone app check" builds and opens the app, unsigned. Sending it to Apple also needs the Apple Developer account (99 US dollars a year), its signing certificate, and an Apple push key added in OneSignal.
