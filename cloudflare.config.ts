import { bindings, defineConfig, defineWorker, exports } from "cf/config";

const name = "meditrack";

export default defineConfig({
  worker: defineWorker({
    name,
    entrypoint: "./worker/index.ts",
    exports: {
      AiQuota: exports.durableObject({ storage: "sqlite" }),
    },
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
      AI_QUOTA: bindings.durableObject({ worker: name, exportName: "AiQuota" }),
    },
    observability: {
      enabled: true,
      traces: { enabled: true, headSamplingRate: 0.01 },
    },
  }),
});
