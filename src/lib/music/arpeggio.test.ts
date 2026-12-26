import { describe, expect, it } from 'vitest';
import { CAGED_SHAPES } from './caged';
import { arpeggioOrder, guitarArpeggio, stackedNotes, type ArpeggioOptions } from './arpeggio';
import { getFretboardDisplay, markerKey } from './fretboardDisplay';
import { SCALES } from './scales';
import { computeFretMap } from './theory';
import { getTuningPreset } from './tunings';

function options(change: Partial<ArpeggioOptions> = {}): ArpeggioOptions {
  const rootPc = change.rootPc ?? 4;
  const intervals = change.intervals ?? SCALES.major.intervals;
  const openStrings = getTuningPreset(6);
  return {
    markers: computeFretMap(openStrings, 12, rootPc, intervals), openStrings, rootPc, intervals, maxFrets: 12,
    chordSize: null, chordRootDegree: 1, progressionNumerals: null, inversion: 0, caged: null, ...change,
  };
}

describe('arpeggio', () => {
  it('plays up, down or both without repeating the ends', () => {
    expect(arpeggioOrder([1, 2, 3, 4], 'up')).toEqual([1, 2, 3, 4]);
    expect(arpeggioOrder([1, 2, 3, 4], 'down')).toEqual([4, 3, 2, 1]);
    expect(arpeggioOrder([1, 2, 3, 4], 'upDown')).toEqual([1, 2, 3, 4, 3, 2]);
    expect(arpeggioOrder([1, 2], 'upDown')).toEqual([1, 2]);
  });

  it('stacks the scale or chord from C3 up, with the root again on top', () => {
    expect(stackedNotes(options({ rootPc: 0 }))).toEqual([[48, 50, 52, 53, 55, 57, 59, 60]]);
    expect(stackedNotes(options({ rootPc: 0, chordSize: 3, inversion: 1 }))).toEqual([[52, 55, 60, 64]]);
    expect(stackedNotes(options({ rootPc: 0, chordSize: 3, progressionNumerals: [2, 5, 1] }))).toEqual([
      [50, 53, 57, 62], [55, 59, 62, 67], [48, 52, 55, 60],
    ]);
  });

  it('gives each note of E major one place, through the open position', () => {
    const [path] = guitarArpeggio(options());
    expect(path.map(({ marker }) => [6 - marker!.stringIndex, marker!.fret])).toEqual([
      [4, 2], [4, 4], [3, 1], [3, 2], [2, 0], [2, 2], [2, 4], [1, 0],
    ]);
  });

  it.each(CAGED_SHAPES)('stays inside the %s position wherever the position has the note', (caged) => {
    for (let rootPc = 0; rootPc < 12; rootPc++) {
      const o = options({ rootPc, caged });
      const inside = getFretboardDisplay({ ...o, scaleLength: 7, currentStep: null }).notes.filter((n) => !n.faded).map((n) => n.marker);
      const keys = new Set(inside.map(markerKey));
      for (const { midi, marker } of guitarArpeggio(o)[0]) {
        expect(keys.has(markerKey(marker!)) || !inside.some((m) => m.midi === midi)).toBe(true);
      }
    }
  });
});
