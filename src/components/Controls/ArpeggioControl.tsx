import {
  ARPEGGIO_PATTERNS, ARPEGGIO_RATES, after, type ArpeggioPattern, type ArpeggioRate,
} from '../../lib/music/arpeggio';
import { PatternIcon, PauseIcon, PlayIcon } from './icons';

const PATTERN_NAMES: Record<ArpeggioPattern, string> = { up: 'Up', down: 'Down', upDown: 'Up and down', random: 'Random' };
const RATE_LABELS: Record<ArpeggioRate, string> = { quarter: '1/4', eighth: '1/8', eighthTriplet: '1/8T', sixteenth: '1/16' };
const RATE_NAMES: Record<ArpeggioRate, string> = {
  quarter: 'Quarter notes', eighth: 'Eighth notes', eighthTriplet: 'Eighth-note triplets', sixteenth: 'Sixteenth notes',
};

type Props = {
  playing: boolean;
  onToggle: () => void;
  pattern: ArpeggioPattern;
  onPattern: (pattern: ArpeggioPattern) => void;
  rate: ArpeggioRate;
  onRate: (rate: ArpeggioRate) => void;
};

/** The arpeggiator, built like the metronome beside it: start/stop, the pattern and the note length. */
export default function ArpeggioControl({ playing, onToggle, pattern, onPattern, rate, onRate }: Props) {
  return (
    <div className="metronome">
      <button
        className={`metronome__play ${playing ? 'metronome__play--active' : ''}`}
        onClick={onToggle}
        aria-label={playing ? 'Stop arpeggio' : 'Start arpeggio'}
        title={playing ? 'Stop' : 'Play these notes'}
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>
      <div className="metronome__divider" />
      <button
        className="metronome__step metronome__step--wide"
        onClick={() => onPattern(after(ARPEGGIO_PATTERNS, pattern))}
        aria-label={`Arpeggio pattern: ${PATTERN_NAMES[pattern]}`}
        title={PATTERN_NAMES[pattern]}
      >
        <PatternIcon pattern={pattern} />
      </button>
      <button
        className="metronome__step metronome__step--last"
        onClick={() => onRate(after(ARPEGGIO_RATES, rate))}
        aria-label={`Arpeggio note length: ${RATE_NAMES[rate]}`}
        title={RATE_NAMES[rate]}
      >
        {RATE_LABELS[rate]}
      </button>
    </div>
  );
}
