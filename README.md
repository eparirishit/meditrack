# MediTrack

MediTrack tracks the medicines in your cabinet, their expiry dates, and your dose schedule. You can scan a package to fill in medicine details or ask the assistant about a medicine or your cabinet.

[Open MediTrack](https://meditrack.rishitepari.com)

## Run locally

Use Node.js 24.22 or later in the Node 24 release line. With nvm, run `nvm install` and `nvm use` from the repository root. Without a version manager, you can start a temporary Node 24 shell with `npm exec --yes --package=node@24 -- sh`.

1. Install dependencies with `npm ci`.
2. For your own instance, configure a [Firebase web app](https://firebase.google.com/docs/web/setup) and copy its settings into `firebase-applet-config.json`. Set `firestoreDatabaseId` to your database ID, or to `(default)` for the default database.
3. Enable [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin), add `localhost` to **Authorized domains**, and publish [`firestore.rules`](firestore.rules) to the database you configured.
4. Copy `.env.example` to `.env.local` and set `OPENAI_API_KEY` to enable the AI features.
5. Run `npm run dev` and open [http://localhost:3000](http://localhost:3000).

Run `npm test` and `npm run lint` to check changes locally.

## AI provider

MediTrack defaults to OpenAI with `gpt-4.1-mini`. To use another Chat Completions-compatible provider, set `AI_BASE_URL`, `AI_API_KEY`, and `AI_MODEL` in `.env.local`. Use the provider's API base URL, such as `https://provider.example/v1`. Production requires HTTPS. The provider must support image inputs, JSON Schema structured outputs, and `max_completion_tokens`.

The scanner accepts JPEG, PNG, WebP, and non-animated GIF uploads up to 8 MB. When you select **Extract Details**, the image goes to the AI provider. A medication report shares the medicine name. The **Review my cabinet** prompt shares the name, purpose, and expiry date for up to 25 entries.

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

The **MediTrack → Cloudflare deployment** n8n workflow listens for pushes to `main` and dispatches the [GitHub Actions deploy workflow](.github/workflows/deploy-cloudflare.yml). Actions tests, lints, and builds the checked-out commit before publishing it. A run skips publishing if a newer commit has reached `main`.

GitHub Actions uses the `CLOUDFLARE_ACCOUNT_ID` repository variable and the `CLOUDFLARE_API_TOKEN` Actions secret. The AI key stays in Cloudflare. To verify a build without publishing, run the GitHub Actions workflow on `main` with the current commit SHA and `dry_run` enabled.

Check **Executions** in n8n if a push does not start a GitHub Actions run. Check the run's logs if the build or deployment fails. To pause automatic deployments, unpublish the n8n workflow.

After deployment, sign in on the custom domain and try a package scan and a medicine question.
