# @ut-dining/updates

Our own server for app updates (issue #398), so publishing JS no longer counts toward Expo's 1,000 update users a month on the Free plan. It speaks the [Expo Updates protocol v1](https://docs.expo.dev/technical-specs/expo-updates-1/) that `expo-updates` already uses, so the app keeps `expo-updates` and only its update URL changes.

Status: the dev app (channel `staging` and PR previews `pr-<n>`) uses `updates-dev.utdining.app`, published by `scripts/ci/mobile-preview.sh`. The App Store app moves to `updates.utdining.app` with the first App Store build made after the production switch; production updates are published by `.github/workflows/ota-production.yml` from `main`. App Store versions built before that keep using EAS Update.

## How it works

- Two Workers on Cloudflare Workers Free, each with one R2 bucket:
  - `ut-dining-updates-dev` at `https://updates-dev.utdining.app`, bucket `ut-dining-updates-dev`, every channel except `production` (`staging`, `pr-<n>`). Files expire after 30 days.
  - `ut-dining-updates` at `https://updates.utdining.app`, bucket `ut-dining-updates`, only the `production` channel. Nothing expires.
- A phone asks `GET /` with `expo-platform`, `expo-runtime-version` and `expo-channel-name`. The Worker reads `latest/<channel>/<runtime>/<platform>.json` from R2 and answers:
  - `204` when nothing is published, the phone already runs it, or it just failed to launch it.
  - a `multipart/mixed` `manifest` part, or a `directive` part for "back to the built-in code", with its `expo-signature` header.
- Files are content-addressed: `GET /assets/<prod|dev>/<sha256 base64url>`, cached for a year.
- `GET /channels/<channel>` is public: the newest publish on a channel (id, runtime, time, message, git commit), without the manifest. `make status` and `make ota-check` read it.
- Signing happens where the private key is (GitHub Actions or Ethan's Mac), never in the Worker. The Worker stores the signed body and signature as they are. The app checks the signature against the certificate in `apps/mobile/certs/<dev|prod>/certificate.pem`, and each file against the hash in the signed manifest.
- Publishing uses the Worker's admin routes with a bearer token per Worker (`PUBLISH_TOKEN_DEV`, `PUBLISH_TOKEN_PROD`): `POST /admin/<bucket>/missing` (which files to upload; dev re-uploads files older than 20 days so the 30-day expiry never removes a live file), `PUT /admin/<bucket>/assets/<hash>`, `PUT /admin/<bucket>/records?channel&runtime-version&platform` and `GET` on the same path for history. The dev token can't touch `production` and the prod token can't touch anything else.
- Workers Free allows 100,000 requests a day for the whole account (the website's Worker shares it) and 10 ms of CPU per request. A check is one R2 read and no crypto. A phone already on the latest update gets a `204` with no body.

## Commands

| Command | What it does |
| --- | --- |
| `make ota-setup ENV=dev` (or `prod`) | One time, on Ethan's Mac: creates the bucket, the signing key (`~/.ut-dining/ota-keys/<env>/`) and certificate (`apps/mobile/certs/<env>/`), the publish token, deploys the Worker with the token, and sets `OTA_PRIVATE_KEY_<ENV>` and `OTA_PUBLISH_TOKEN_<ENV>` on GitHub (prod ones in the `app-store` environment). Safe to run again; it never replaces a key. |
| `make ota-publish CHANNEL=staging` | Exports the iOS bundle with the EAS environment variables (`eas env:exec`), builds and signs the manifest, uploads missing files and makes it live. `CHANNEL=production ARGS=--production` for the App Store app. `ARGS=--dry-run` stops before uploading. |
| `make ota-rollback ARGS="--channel staging --runtime-version <v>"` | Lists the last 20 publishes. Add `--to <update id>` to republish one as the newest, or `--to embedded` to send phones back to the code built into the app. |
| `make ota-verify ARGS="--channel staging --runtime-version <v> --certificate apps/mobile/certs/dev/certificate.pem"` | Fetches the update like a phone does and checks the signature and every file's hash. |

`publish.sh` needs `OTA_PUBLISH_TOKEN_DEV` and `OTA_PRIVATE_KEY_DEV` (or `OTA_PRIVATE_KEY_DEV_PATH`), or the `_PROD` pair for production. `OTA_URL` points the scripts at another server, such as `wrangler dev` on `http://localhost:8787` with a `.dev.vars` file holding the tokens.

`updates-deploy.yml` deploys the dev Worker on pushes to `staging` and the prod Worker on pushes to `main`, once `make ota-setup` has created each one.

## Rollback

- A bad update: `make ota-rollback ARGS="--channel production --runtime-version 2.2.0 --production --to <good id>"` republishes the good one with a new id and time, so phones take it at the next launch.
- A bad update and no good one: `--to embedded` tells phones to go back to the code in their App Store build.
- The server is down: phones keep the update they have and try again at the next launch.

## Keys

Back up `~/.ut-dining/ota-keys/prod/` in a password manager. App builds carrying `apps/mobile/certs/prod/certificate.pem` take only updates signed with that key, so losing it means no more updates until the next App Store build with a new certificate. The certificate is valid for 10 years.
