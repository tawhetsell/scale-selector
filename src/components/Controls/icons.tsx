import type { ReactNode } from 'react';
import type { ArpeggioPattern } from '../../lib/music/arpeggio';

const Icon = ({ children, filled = false }: { children: ReactNode; filled?: boolean }) => (
  <svg
    width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"
    fill={filled ? 'currentColor' : 'none'}
    stroke={filled ? 'none' : 'currentColor'}
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
  >
    {children}
  </svg>
);

export const PlayIcon = () => <Icon filled><polygon points="6,4 20,12 6,20" /></Icon>;
export const PauseIcon = () => (
  <Icon filled>
    <rect x="6" y="4" width="4" height="16" rx="1" />
    <rect x="14" y="4" width="4" height="16" rx="1" />
  </Icon>
);
export const MetronomeIcon = () => <Icon><path d="M9 3h6l4 18H5zM6.2 15h11.6M12 15l6-10" /></Icon>;
export const SunIcon = () => (
  <Icon><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5" /></Icon>
);
export const MoonIcon = () => <Icon filled><path d="M20.5 14.5A9 9 0 0 1 9.5 3.5a9 9 0 1 0 11 11z" /></Icon>;
export const EnterFullScreenIcon = () => <Icon><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></Icon>;
export const ExitFullScreenIcon = () => <Icon><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" /></Icon>;
export const GuitarIcon = () => (
  <Icon>
    <rect x="4" y="2" width="16" height="20" rx="2" />
    <path d="M4 7h16M8 2v20M12 2v20M16 2v20" />
    <circle cx="12" cy="14" r="2" fill="currentColor" stroke="none" />
  </Icon>
);
export const PianoIcon = () => (
  <Icon>
    <rect x="2" y="4" width="20" height="16" rx="1" />
    <path d="M6 4v16M10 4v16M14 4v16M18 4v16" />
    <path d="M4 4h3v9H4zM11 4h3v9h-3z" fill="currentColor" stroke="none" />
  </Icon>
);

const PATTERN_PATHS: Record<ArpeggioPattern, string> = {
  up: 'M12 20V4M6 10l6-6 6 6',
  down: 'M12 4v16M6 14l6 6 6-6',
  upDown: 'M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4',
  random: 'M3 6h4l10 12h4M3 18h4l3-3.6M14 9.6 17 6h4M18 3l3 3-3 3M18 15l3 3-3 3',
};
export const PatternIcon = ({ pattern }: { pattern: ArpeggioPattern }) => <Icon><path d={PATTERN_PATHS[pattern]} /></Icon>;
