import { useMemo } from 'react';
import { encode } from 'uqr';

/** `link` as a QR code in SVG, one square per dark module, dark on white whatever the theme so it scans. */
export function QrCode({ link, label, className = 'learn-teacher-qr' }: { link: string; label: string; className?: string }) {
  const data = useMemo(() => encode(link, { ecc: 'M', border: 2 }).data, [link]);
  const size = data.length;
  const path = data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return (
    <svg className={className} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
