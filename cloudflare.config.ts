import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "meditrack",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-07",
    compatibilityFlags: [
      "nodejs_compat",
      "nodejs_compat_populate_process_env",
      "fetch_redirect_error",
    ],
    domains: ["meditrack.rishitepari.com"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      OPENAI_API_KEY: bindings.secret(),
    },
    observability: {
      enabled: true,
      traces: { enabled: true, headSamplingRate: 0.01 },
    },
  }),
});
