/**
 * Stands in for the Tauri plugins the Quantus frontend imports. Outside the desktop shell
 * (`inShell` is false) `shell.ts` never calls them; they only have to exist with their types.
 */
const unavailable = (): never => {
  throw new Error('Not available in the web app.');
};

export const listen = async <T>(_event: string, _handler: (event: { payload: T }) => void) => () => {};
export const writeText = async (text: string) => navigator.clipboard.writeText(text);
export const save = async (_options: unknown): Promise<string | null> => unavailable();
