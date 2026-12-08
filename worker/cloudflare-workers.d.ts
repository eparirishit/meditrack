declare module 'cloudflare:workers' {
  export const env: unknown;

  export class DurableObject {
    protected ctx: {
      storage: {
        kv: {
          get<T>(key: string): T | undefined;
          put(key: string, value: unknown): void;
        };
      };
    };
  }
}
