import { useEffect, useState } from 'react';
import type { Device } from '@sdk/subject';

/**
 * What the learner works on (design/exercise-types.md § F). A station that needs more room or a
 * finer pointer than the device has is not offered there.
 */
export type { Device };

const DESKTOP = '(min-width: 900px) and (pointer: fine)';
const TABLET = '(min-width: 600px)';

/**
 * Below 600 px a phone; from 900 px with a fine pointer (a mouse) a desktop; anything between, or
 * wide but by touch, a tablet.
 */
export function deviceFor(desktop: boolean, wide: boolean): Device {
  return desktop ? 'desktop' : wide ? 'tablet' : 'phone';
}

function current(): Device {
  // Without matchMedia (tests), as on a desktop.
  if (typeof window.matchMedia !== 'function') return 'desktop';
  return deviceFor(window.matchMedia(DESKTOP).matches, window.matchMedia(TABLET).matches);
}

/** The device class, following a resized window or a rotated tablet. */
export function useDevice(): Device {
  const [device, setDevice] = useState(current);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const queries = [DESKTOP, TABLET].map((query) => window.matchMedia(query));
    const changed = () => setDevice(current());
    for (const query of queries) query.addEventListener('change', changed);
    return () => queries.forEach((query) => query.removeEventListener('change', changed));
  }, []);
  return device;
}

/** Whether something that needs `devices` (all, if it names none) is offered on `device`. */
export const offeredOn = (devices: readonly Device[] | undefined, device: Device) => !devices || devices.includes(device);
