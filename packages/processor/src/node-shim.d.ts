/** Ambient Node pieces for the deploy graph. Avoids `"types": ["node"]` / `@types/node` on Vercel. */

declare const process: {
  readonly env: Record<string, string | undefined>;
};

declare module "node:crypto" {
  interface Hash {
    update(data: string): Hash;
    digest(): Uint8Array;
  }

  export function createHash(algorithm: string): Hash;
  export function timingSafeEqual(a: ArrayBufferView, b: ArrayBufferView): boolean;
}
