import type { ReactNode } from 'react';
import { ExitFullScreenIcon, MetronomeIcon, PauseIcon, PlayIcon } from './icons';

export type MarginButton = {
  label: string; // what it changes
  value: string; // the current choice
  /** A small caption over the content. */
  caption?: string;
  content: ReactNode;
  onClick: () => void;
  isOn?: boolean;
  disabled?: boolean;
};

/** The full-screen view's column of small square buttons, in the margin beside the instrument. */
export default function MarginButtons({
  onExit, isMetronomePlaying, toggleMetronome, isArpeggioPlaying, toggleArpeggio, buttons,
}: {
  onExit: () => void;
  isMetronomePlaying: boolean;
  toggleMetronome: () => void;
  isArpeggioPlaying: boolean;
  toggleArpeggio: () => void;
  buttons: MarginButton[];
}) {
  const all: MarginButton[] = [
    { label: 'Metronome', value: isMetronomePlaying ? 'Playing' : 'Stopped', content: <MetronomeIcon />, onClick: toggleMetronome, isOn: isMetronomePlaying },
    { label: 'Arpeggio', value: isArpeggioPlaying ? 'Playing' : 'Stopped', content: isArpeggioPlaying ? <PauseIcon /> : <PlayIcon />, onClick: toggleArpeggio, isOn: isArpeggioPlaying },
    ...buttons,
  ];
  return (
    <div className="margin-buttons">
      <button className="margin-buttons__exit" onClick={onExit} autoFocus aria-label="Exit full screen" title="Exit full screen">
        <ExitFullScreenIcon />
      </button>
      {all.map((b) => (
        <button
          key={b.label}
          className={`margin-button ${b.isOn ? 'margin-button--on' : ''}`}
          onClick={b.onClick}
          disabled={b.disabled}
          aria-label={`${b.label}: ${b.value}`}
          title={`${b.label}: ${b.value}`}
        >
          {b.caption && <span className="margin-button__caption">{b.caption}</span>}
          {b.content}
        </button>
      ))}
    </div>
  );
}
