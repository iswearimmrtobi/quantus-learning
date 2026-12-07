// What the Quantus helpers a pack imports expect of the app around them, for the typecheck in the
// packs container: the app's own tsconfig has the Tauri stand-ins and Vite's types instead.
declare module '@tauri-apps/api/core' {
  export function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>;
}

interface ImportMeta {
  glob<T = unknown>(pattern: string, options?: { eager?: boolean; import?: string }): Record<string, T>;
}
