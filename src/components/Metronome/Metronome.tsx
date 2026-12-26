import { useState } from 'react';
import { PauseIcon, PlayIcon } from '../Controls/icons';
import './Metronome.css';

export const MIN_BPM = 40;
export const MAX_BPM = 240;

const clampBpm = (value: number) => Math.max(MIN_BPM, Math.min(MAX_BPM, value));

type Props = {
  playing: boolean;
  onToggle: () => void;
  bpm: number; // the arpeggiator follows it too
  onBpm: (bpm: number) => void;
};

export default function Metronome({ playing, onToggle, bpm, onBpm }: Props) {
  // What's typed in the BPM field; it may be incomplete ("9" on the way to "90")
  const [bpmText, setBpmText] = useState(String(bpm));

  const applyBpm = (value: number) => {
    const next = clampBpm(value);
    onBpm(next);
    setBpmText(String(next));
  };

  const handleBpmChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setBpmText(text);
    const val = parseInt(text, 10);
    // Apply in-range values right away; anything else waits for blur or Enter
    if (!isNaN(val) && val >= MIN_BPM && val <= MAX_BPM) {
      onBpm(val);
    }
  };

  const commitBpmText = () => {
    const val = parseInt(bpmText, 10);
    if (isNaN(val)) {
      setBpmText(String(bpm));
    } else {
      applyBpm(val);
    }
  };

  const nudgeBpm = (delta: number) => {
    applyBpm(bpm + delta);
  };

  return (
    <div className="metronome">
      <button
        className={`metronome__play ${playing ? 'metronome__play--active' : ''}`}
        onClick={onToggle}
        aria-label={playing ? 'Stop metronome' : 'Start metronome'}
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>

      <div className="metronome__divider" />

      <input
        type="number"
        className="metronome__bpm-input"
        value={bpmText}
        onChange={handleBpmChange}
        onBlur={commitBpmText}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commitBpmText();
        }}
        min={MIN_BPM}
        max={MAX_BPM}
        step={1}
        aria-label="BPM"
      />

      <div className="metronome__arrows">
        <button
          className="metronome__arrow"
          onClick={() => nudgeBpm(1)}
          aria-label="Increase BPM"
        >
          <svg viewBox="0 0 10 6" fill="currentColor" aria-hidden="true">
            <polygon points="5,0 10,6 0,6" />
          </svg>
        </button>
        <button
          className="metronome__arrow"
          onClick={() => nudgeBpm(-1)}
          aria-label="Decrease BPM"
        >
          <svg viewBox="0 0 10 6" fill="currentColor" aria-hidden="true">
            <polygon points="0,0 10,0 5,6" />
          </svg>
        </button>
      </div>
    </div>
  );
}
