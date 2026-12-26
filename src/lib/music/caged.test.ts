import { describe, expect, it } from 'vitest';
import { CAGED_SHAPES, cagedBox, cagedForm, cagedLabel, cagedPositions, nextCaged, type CagedShape } from './caged';
import { getChordDegrees, type ChordSize, type Inversion } from './chords';
import { SCALES } from './scales';
import { computeFretMap } from './theory';
import { getTuningPreset } from './tunings';

const C = 0;
const E = 4;

/** The form as tab, lowest string first: a fret per string, x for a string not played. */
function tab(
  shape: CagedShape,
  { keyPc = C, root = 1, size = 3, inversion = 0, strings = 6, drop = false, maxFrets = 24 }: {
    keyPc?: number;
    root?: number;
    size?: ChordSize;
    inversion?: Inversion;
    strings?: number;
    drop?: boolean;
    maxFrets?: number;
  } = {}
): string | null {
  const open = getTuningPreset(strings, drop);
  const markers = computeFretMap(open, maxFrets, keyPc, SCALES.major.intervals);
  const pc = markers.find((m) => m.degree === root)!.pc;
  const [position] = cagedPositions(shape, pc, open, maxFrets);
  const form = cagedForm(position, markers, getChordDegrees(7, root, size, inversion));
  return form ? open.map((_, i) => String(form.find((m) => m.stringIndex === i)?.fret ?? 'x')).join(' ') : null;
}

describe('CAGED forms', () => {
  it.each([
    ['C', 'x 3 2 0 1 0'],
    ['A', 'x 3 5 5 5 3'],
    ['G', '8 7 5 5 5 8'],
    ['E', '8 10 10 9 8 8'],
    ['D', 'x x 10 12 13 12'],
  ] as [CagedShape, string][])('C major in the %s shape', (shape, expected) => {
    expect(tab(shape)).toBe(expected);
  });

  it.each([
    ['A', 6, 'x 0 2 2 1 0'], // Am
    ['E', 6, '5 7 7 5 5 5'], // Am barre
    ['D', 2, 'x x 0 2 3 1'], // Dm
    ['A', 7, 'x 2 3 4 3 1'], // Bdim
  ] as [CagedShape, number, string][])('minor and diminished chords: %s shape, degree %i', (shape, root, expected) => {
    expect(tab(shape, { root })).toBe(expected);
  });

  it.each([
    ['C', 1, 'x 3 2 0 0 0'], // Cmaj7
    ['E', 1, '8 10 9 9 8 8'], // Cmaj7 barre
    ['G', 5, '3 2 0 0 0 1'], // G7
    ['E', 5, '3 5 3 4 3 3'], // G7 barre
    ['A', 6, 'x 0 2 0 1 0'], // Am7
    ['D', 2, 'x x 0 2 1 1'], // Dm7
  ] as [CagedShape, number, string][])('tetrads put the seventh in place of a doubled note: %s shape, degree %i', (shape, root, expected) => {
    expect(tab(shape, { root, size: 4 })).toBe(expected);
  });

  it('inversions leave out the strings below the bass', () => {
    expect(tab('C', { inversion: 1 })).toBe('0 3 2 0 1 0'); // C/E
    expect(tab('A', { inversion: 2 })).toBe('3 3 5 5 5 3'); // C/G
    expect(tab('E', { inversion: 1 })).toBe('x x x 9 8 8');
  });

  it('gives nothing when an inversion leaves the shape without a chord tone', () => {
    expect(tab('A', { inversion: 1 })).toBeNull(); // E only on the 2nd string: E C is all that's left
  });

  it('moves onto the real strings by pitch in drop tuning', () => {
    // D major, low string tuned to D: the E shape's root is two frets higher on the 6th string
    expect(tab('E', { keyPc: 2, drop: true })).toBe('12 12 12 11 10 10');
    expect(tab('D', { keyPc: 2, drop: true })).toBe('x x 0 2 3 2');
  });

  it('uses only the top six strings of a 7-string', () => {
    expect(tab('E', { keyPc: E, strings: 7 })).toBe('x 0 2 2 1 0 0');
  });

  it('goes at the lowest place the whole shape fits on the neck', () => {
    const open = getTuningPreset(6);
    expect(cagedPositions('C', C, open, 24).map((p) => p.rootFret)).toEqual([3, 15]);
    expect(cagedPositions('D', C, open, 24).map((p) => p.rootFret)).toEqual([10]); // 22 would need fret 25
    // F in the G shape fits nowhere on 12 frets (fret 1 needs fret -2; fret 13 is off the end): the nearest
    expect(cagedPositions('G', 5, open, 12).map((p) => p.rootFret)).toEqual([13]);
  });
});

describe('CAGED positions', () => {
  const open = getTuningPreset(6);
  const box = (shape: CagedShape, keyPc: number, stringIndex = 0, tuning = open) =>
    cagedBox(cagedPositions(shape, keyPc, tuning, 24)[0], stringIndex);

  it('are five frets that join up going up the neck', () => {
    // G major: G shape (open), E, D, C, A
    expect(['G', 'E', 'D', 'C', 'A'].map((s) => box(s as CagedShape, 7))).toEqual([
      { minFret: 0, maxFret: 4 },
      { minFret: 2, maxFret: 6 },
      { minFret: 4, maxFret: 8 },
      { minFret: 7, maxFret: 11 },
      { minFret: 9, maxFret: 13 },
    ]);
  });

  it('start at the nut rather than reach past it', () => {
    expect(box('E', E)).toEqual({ minFret: 0, maxFret: 4 });
  });

  it('move with the dropped string', () => {
    const drop = getTuningPreset(6, true);
    expect(box('E', 2, 0, drop)).toEqual({ minFret: 11, maxFret: 15 });
    expect(box('E', 2, 1, drop)).toEqual({ minFret: 9, maxFret: 13 });
  });
});

describe('the CAGED menu', () => {
  it('names each shape with its root string', () => {
    expect(CAGED_SHAPES.map(cagedLabel)).toEqual(['C (5th)', 'A (5th)', 'G (6th)', 'E (6th)', 'D (4th)']);
  });

  it('steps through Off and the shapes in order', () => {
    const seen = [nextCaged(null)];
    while (seen[seen.length - 1] !== null) seen.push(nextCaged(seen[seen.length - 1]));
    expect(seen).toEqual(['C', 'A', 'G', 'E', 'D', null]);
  });
});
