import { useSyncExternalStore } from 'react';
import { loadPacks, type Packs } from './loader';

/**
 * The subjects of the content packs, loaded once for the page: in the built site from
 * `config.json` next to it, on the dev server from content/ itself. Null while loading.
 */
let packs: Packs | null = null;
let loading: Promise<Packs> | null = null;
const listeners = new Set<() => void>();

/** Starts loading the packs, once; the same promise after. */
export function startPacks(): Promise<Packs> {
  loading ??= (
    import.meta.env.DEV
      ? // Behind the flag, so the built site has no copy of the sources.
        import('./sources').then(({ sourcePacks }) => sourcePacks())
      : loadPacks(new URL(`${import.meta.env.BASE_URL}config.json`, window.location.href).href)
  ).then((loaded) => {
    packs = loaded;
    listeners.forEach((listener) => listener());
    return loaded;
  });
  return loading;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The packs loaded, or null while they load. */
export const usePacks = () => useSyncExternalStore(subscribe, () => packs);
