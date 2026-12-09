# MediTrack

MediTrack tracks the medicines in your cabinet, their expiry dates, and your dose schedule. You can scan a package to fill in medicine details or ask the assistant about a medicine or your cabinet.

[Open MediTrack](https://meditrack.rishitepari.com)

## Run locally

Use Node.js 24.22 or later in the Node 24 release line. With nvm, run `nvm install` and `nvm use` from the repository root. Without a version manager, you can start a temporary Node 24 shell with `npm exec --yes --package=node@24 -- sh`.

1. Install dependencies with `npm ci`.
2. For your own instance, configure a [Firebase web app](https://firebase.google.com/docs/web/setup) and copy its settings into `firebase-applet-config.json`. Set the same database ID in `firestoreDatabaseId` and `firebase.json`, or use `(default)` for the default database.
3. Enable [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin), add `localhost` to **Authorized domains**, and publish the [Firestore rules](firestore.rules) and [indexes](firestore.indexes.json) to the database you configured.
4. Copy `.env.example` to `.env.local` and set `OPENAI_API_KEY` to enable the AI features.
5. Run `npm run dev` and open [http://localhost:3000](http://localhost:3000).

Run `npm test` and `npm run lint` to check changes locally.

## AI provider

MediTrack defaults to OpenAI with `gpt-4.1-mini`. To use another Chat Completions-compatible provider, set `AI_BASE_URL`, `AI_API_KEY`, and `AI_MODEL` in `.env.local`. Use the provider's API base URL, such as `https://provider.example/v1`. Production requires HTTPS. The provider must support image inputs, JSON Schema structured outputs, and `max_completion_tokens`.

The scanner accepts JPEG, PNG, WebP, and non-animated GIF uploads up to 8 MB. It re-encodes uploads as JPEGs in the browser to remove source metadata before sending the image when you select **Extract Details**. Check the product name and the separate **Composition** field against the package before saving. A medication report shares the medicine name and any saved composition. The **Review my cabinet** prompt shares the name, purpose, and expiry date for up to 25 entries.

Saving a scanned medicine keeps the same prepared JPEG in a private Firestore document. Open **Scan photo** in the medicine details to review it. The photo is deleted with the medicine. Publish the updated Firestore rules and indexes before releasing this feature.

MediTrack sends `store: false` to the provider. OpenAI's default API abuse-monitoring logs may retain content for up to 30 days, subject to the exceptions in its policy. Check the configured project's retention controls before submitting personal information. [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data)

The Worker allows 30 AI requests per account per local day and up to 8 in a rolling minute. The daily allowance resets at midnight in the account’s detected time zone. An active allowance keeps its time zone across devices. Across the app, the Worker allows 100 requests per UTC day and 1,000 per UTC calendar month. Scans, reports, and questions share the limits, and an admitted provider attempt counts even if it fails. The Worker persists its quotas. A standalone Next.js process uses in-memory quotas. Provider billing controls govern dollar-denominated limits.

## Firestore

`firebase.json` targets the named database used by the app. The rules scope each medicine to its owner. The index supports the cabinet's owner filter and expiry sort.

AI Assistant saves signed-in conversations in Firestore under the account that created them. Chats stay there until deleted from History, which removes the saved title and transcript together. For follow-up answers, the AI provider receives up to four prior answered exchanges from the open chat, with each prior message capped at 1,000 characters. New Chat starts with no prior context.

Publish the updated Firestore rules and indexes to the configured database before releasing chat history. The Worker deployment workflow deploys the app only, and AI Assistant saves each question before sending it to the provider.

To verify chat isolation, start the Firestore emulator for `demo-meditrack` with `firestore.rules` loaded in the default database. Run `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node --test tests/ai-chat-firestore.test.mjs` against that emulator.

Use `npx firebase firestore:indexes --project <project-id> --database <database-id>` to inspect deployed indexes. In Firebase Console, select the same database under Firestore and compare its Rules tab with `firestore.rules`. Wait for the index to finish building before relying on the cabinet query.

Dose completion is stored on the current browser. Tabs share completion for the same account and local calendar day.

## Deploy to Cloudflare Workers

Use the same Node 24 shell for the build and the Cloudflare CLI. The Worker is configured for `meditrack.rishitepari.com`. For your own deployment, set the Worker name and domain in [`cloudflare.config.ts`](cloudflare.config.ts). Cloudflare manages the DNS record and HTTPS certificate.

1. Add the deployment hostname to **Firebase Authentication → Settings → Authorized domains**.
2. For the first deployment, create a local `.dev.vars` file with `OPENAI_API_KEY=...`. Git ignores this file, and Cloudflare uploads the key as a Worker secret.
3. Install dependencies and verify the production bundle.

   ```sh
   npm ci
   npm test
   npm run build:worker
   ./node_modules/.bin/cf deploy --prebuilt --dry-run
   ```

4. Sign in to the Cloudflare account that manages the domain and deploy the built Worker.

   ```sh
   ./node_modules/.bin/cf auth login
   ./node_modules/.bin/cf deploy --prebuilt --secrets-file .dev.vars
   ```

For later deployments, omit `--secrets-file .dev.vars` to keep the existing Worker key.

### Automatic deployment

Pushes to `main` trigger the [GitHub Actions deploy workflow](.github/workflows/deploy-cloudflare.yml). It tests, lints, and builds the commit before publishing it to Cloudflare Workers. A run skips publishing if a newer commit has reached `main`.

GitHub Actions uses the `CLOUDFLARE_ACCOUNT_ID` repository variable and the `CLOUDFLARE_API_TOKEN` Actions secret. The AI key stays in Cloudflare. To verify a build without publishing, run the workflow manually on `main` and leave `dry_run` enabled.

Check the GitHub Actions run's logs if a build or deployment fails. To pause automatic deployments, disable the workflow in GitHub Actions.

After deployment, sign in on the custom domain and try a package scan and a medicine question.
