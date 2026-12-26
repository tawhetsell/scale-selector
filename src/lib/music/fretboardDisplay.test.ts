import { describe, expect, it } from 'vitest';
import { getChordDegrees, type ChordSize, type Inversion } from './chords';
import type { CagedShape } from './caged';
import { findChordShape, getFretboardDisplay, hasThickRing, type FretboardDisplayOptions } from './fretboardDisplay';
import { SCALES } from './scales';
import { computeFretMap } from './theory';
import { getTuningPreset } from './tunings';
import { findChordShapes, getPositionWindow } from './voicings';

const E_MAJOR = SCALES.major.intervals;
const STANDARD = getTuningPreset(6);
const markers = computeFretMap(STANDARD, 12, 4, E_MAJOR); // E major, 6 strings, 12 frets

const display = (options: Partial<FretboardDisplayOptions>) =>
  getFretboardDisplay({
    markers,
    openStrings: STANDARD,
    rootPc: 4,
    scaleLength: 7,
    maxFrets: 12,
    chordSize: 3,
    chordRootDegree: 1,
    progressionNumerals: null,
    inversion: 0,
    caged: null,
    currentStep: null,
    ...options,
  });

const positions = (notes: { marker: { stringIndex: number; fret: number } }[]) =>
  notes.map(({ marker }) => [marker.stringIndex, marker.fret]);
const ringed = (options: Partial<FretboardDisplayOptions>) =>
  display(options).notes.filter((n) => hasThickRing(n.ring));
const anchorOf = (options: Partial<FretboardDisplayOptions>) =>
  positions(display(options).notes.filter((n) => n.ring === 'anchor'));
const unfaded = (options: Partial<FretboardDisplayOptions>) => display(options).notes.filter((n) => !n.faded);
const sorted = (list: number[][]) => [...list].sort((a, b) => a[0] - b[0] || a[1] - b[1]);

const I_IV_V = [1, 4, 5];

describe('findChordShape', () => {
  // Root on the 4th string (D): E at fret 2, so the position is frets 0-5
  const window = getPositionWindow(markers, 2, 12);
  const shape = (root: number, inversion: Inversion, size: ChordSize = 3) =>
    findChordShape(markers, getChordDegrees(7, root, size, inversion), window)!.map((m) => [m.stringIndex, m.fret]);

  it('uses the frets 0-5 position for the root on the 4th string', () => {
    expect(window).toEqual({ minFret: 0, maxFret: 5 });
  });

  it.each([
    [1, 0, [[2, 2], [3, 1], [4, 0]]], // E G# B
    [1, 1, [[0, 4], [1, 2], [2, 2]]], // G# B E
    [1, 2, [[1, 2], [2, 2], [3, 1]]], // B E G#
    [4, 0, [[0, 5], [1, 4], [2, 2]]], // A C# E
    [5, 2, [[0, 2], [1, 2], [2, 1]]], // F# B D#
  ] as [number, Inversion, number[][]][])(
    'inside the position, picks the shape with the lowest bass (degree %i, inversion %i)',
    (root, inversion, expected) => {
      expect(shape(root, inversion)).toEqual(expected); // bass note first
    }
  );

  it('falls back to the nearest shape outside the position', () => {
    // B in 1st inversion (D# F# B): D# on the 5th string at fret 6, F# and B at fret 4
    expect(shape(5, 1)).toEqual([[1, 6], [2, 4], [3, 4]]);
  });

  it('finds four-string shapes for tetrads', () => {
    const f = shape(2, 0, 4); // F#m7
    expect(f).toHaveLength(4);
    expect(f.map(([s]) => s)).toEqual([f[0][0], f[0][0] + 1, f[0][0] + 2, f[0][0] + 3]);
  });

  it('without a window, takes the lowest-bass shape on the whole neck', () => {
    const degrees = getChordDegrees(7, 1, 3, 0);
    const all = findChordShapes(markers, degrees, 1);
    const lowest = all.reduce((a, b) => (b[0].midi < a[0].midi ? b : a));
    expect(findChordShape(markers, degrees, null)).toEqual(lowest);
  });

  it.each([
    [2, 1],
    [7, 2],
  ] as [number, Inversion][])('with no playable shape, gives just the lowest bass note (G Enigmatic, drop, degree %i)', (root, inversion) => {
    // The only two setups with no playable shape: G Enigmatic tetrads in drop tuning on 6 strings
    const enigmatic = computeFretMap(getTuningPreset(6, true), 12, 7, SCALES.enigmatic.intervals);
    const degrees = getChordDegrees(7, root, 4, inversion);
    expect(findChordShapes(enigmatic, degrees, degrees[0])).toEqual([]);
    const result = findChordShape(enigmatic, degrees, getPositionWindow(enigmatic, 2, 12))!;
    expect(result).toHaveLength(1);
    expect(result[0].degree).toBe(degrees[0]);
  });
});

describe('getFretboardDisplay: scale mode', () => {
  it('draws every scale note with a medium ring on degree 1 only', () => {
    const { notes, chordsByDegree } = display({ chordSize: null });
    expect(notes).toHaveLength(markers.length);
    expect(notes.every((n) => n.ring === (n.marker.degree === 1 ? 'accent' : 'plain'))).toBe(true);
    expect(notes.some((n) => n.faded)).toBe(false);
    expect(chordsByDegree).toBeNull();
  });

  it('with a CAGED shape, fades the notes outside its position and haloes the root it is built on', () => {
    // E major in the E shape: open position, frets 0-4, built on the open low E
    const { notes } = display({ chordSize: null, caged: 'E' });
    expect(notes).toHaveLength(markers.length);
    expect(notes.every((n) => n.faded === n.marker.fret > 4)).toBe(true);
    expect(anchorOf({ chordSize: null, caged: 'E' })).toEqual([[0, 0]]);
    // The C shape: built on E on the 5th string at fret 7, frets 4-8
    expect(unfaded({ chordSize: null, caged: 'C' }).every((n) => n.marker.fret >= 4 && n.marker.fret <= 8)).toBe(true);
    expect(anchorOf({ chordSize: null, caged: 'C' })).toEqual([[1, 7]]);
  });

  it('with a CAGED shape, rings the key’s chord in that shape: halo on its root, medium rings on the rest', () => {
    const accents = (caged: CagedShape, options: Partial<FretboardDisplayOptions> = {}) =>
      sorted(positions(display({ chordSize: null, caged, ...options }).notes.filter((n) => n.ring === 'accent')));
    expect(accents('E')).toEqual([[1, 2], [2, 2], [3, 1], [4, 0], [5, 0]]); // open E: 0 2 2 1 0 0
    expect(accents('C')).toEqual([[2, 6], [3, 4], [4, 5], [5, 4]]); // x 7 6 4 5 4
    // Only those: no other degree-1 notes get the medium ring
    expect(display({ chordSize: null, caged: 'E' }).notes.filter((n) => n.ring !== 'plain')).toHaveLength(6);
  });

  it('with a CAGED shape, finds the key’s chord in a pentatonic scale too', () => {
    // E minor pentatonic in the E shape: open Em, 0 2 2 0 0 0
    const pentatonic = computeFretMap(STANDARD, 12, 4, SCALES.pentatonicMinor.intervals);
    const notes = display({ markers: pentatonic, scaleLength: 5, chordSize: null, caged: 'E' }).notes;
    expect(sorted(positions(notes.filter((n) => n.ring !== 'plain')))).toEqual([[0, 0], [1, 2], [2, 2], [3, 0], [4, 0], [5, 0]]);
  });
});

describe('getFretboardDisplay: single chord', () => {
  for (const inversion of [0, 1, 2] as Inversion[]) {
    it(`draws every chord tone and rings one shape with the halo on the bass (inversion ${inversion})`, () => {
      const degrees = getChordDegrees(7, 4, 3, inversion);
      const { notes } = display({ chordRootDegree: 4, inversion });
      expect(notes).toHaveLength(markers.filter((m) => degrees.includes(m.degree)).length);
      const thick = notes.filter((n) => hasThickRing(n.ring));
      expect(thick).toHaveLength(3);
      expect(new Set(thick.map((n) => n.marker.degree))).toEqual(new Set(degrees));
      expect(new Set(thick.map((n) => n.marker.stringIndex)).size).toBe(3);
      const anchors = notes.filter((n) => n.ring === 'anchor');
      expect(anchors).toHaveLength(1);
      expect(anchors[0].marker.degree).toBe(degrees[0]);
      // No medium ring on degree 1 or on the chord root while a shape is shown
      expect(notes.filter((n) => !hasThickRing(n.ring)).every((n) => n.ring === 'plain')).toBe(true);
    });
  }

  it('with CAGED Off, rings the lowest close shape, nearest the nut on a unison', () => {
    // E: the E on the 4th string at fret 2 rather than the same pitch on the 6th at fret 12
    expect(sorted(positions(ringed({})))).toEqual([[2, 2], [3, 1], [4, 0]]);
    expect(sorted(positions(ringed({ chordRootDegree: 4 })))).toEqual([[0, 5], [1, 4], [2, 2]]);
    expect(display({}).notes.some((n) => n.faded)).toBe(false);
  });

  it.each([
    ['C', [[1, 7], [2, 6], [3, 4], [4, 5], [5, 4]]], // x 7 6 4 5 4
    ['A', [[1, 7], [2, 9], [3, 9], [4, 9], [5, 7]]], // x 7 9 9 9 7
    ['G', [[0, 12], [1, 11], [2, 9], [3, 9], [4, 9], [5, 12]]],
    ['E', [[0, 0], [1, 2], [2, 2], [3, 1], [4, 0], [5, 0]]], // open E
    ['D', [[2, 2], [3, 4], [4, 5], [5, 4]]], // x x 2 4 5 4
  ] as [CagedShape, number[][]][])('rings the chord’s %s shape with the halo on its bass', (caged, expected) => {
    expect(sorted(positions(ringed({ caged })))).toEqual(sorted(expected));
    expect(anchorOf({ caged })).toEqual([expected[0]]);
  });

  it('places the shape for the chord’s own root and fades the tones outside its position', () => {
    // A (IV) in the E shape: the barre at fret 5, in frets 4-8
    expect(sorted(positions(ringed({ chordRootDegree: 4, caged: 'E' })))).toEqual(
      sorted([[0, 5], [1, 7], [2, 7], [3, 6], [4, 5], [5, 5]])
    );
    const { notes } = display({ chordRootDegree: 4, caged: 'E' });
    expect(notes.filter((n) => !n.faded).every((n) => n.marker.fret >= 4 && n.marker.fret <= 8)).toBe(true);
    expect(notes.filter((n) => hasThickRing(n.ring)).every((n) => !n.faded)).toBe(true);
  });

  it('with an inversion that leaves the shape incomplete, rings the close shape nearest its position', () => {
    // E/G# in the A shape (frets 6-10): no complete form, and no close triad inside the position
    // either; the nearest is one fret past it (G# on the 5th string at fret 11)
    expect(sorted(positions(ringed({ caged: 'A', inversion: 1 })))).toEqual([[1, 11], [2, 9], [3, 9]]);
    expect(display({ caged: 'A', inversion: 1 }).notes.find((n) => n.ring === 'anchor')!.marker.degree).toBe(3);
  });

  it('rings four strings for tetrads', () => {
    const thick = ringed({ chordSize: 4, chordRootDegree: 2 });
    expect(thick).toHaveLength(4);
    expect(new Set(thick.map((n) => n.marker.degree))).toEqual(new Set([2, 4, 6, 1]));
  });

  it.each([
    [2, 1],
    [7, 2],
  ] as [number, Inversion][])('with no playable shape, rings only the bass (G Enigmatic, drop, degree %i)', (root, inversion) => {
    const enigmatic = computeFretMap(getTuningPreset(6, true), 12, 7, SCALES.enigmatic.intervals);
    const degrees = getChordDegrees(7, root, 4, inversion);
    const { notes } = display({ markers: enigmatic, chordSize: 4, chordRootDegree: root, inversion });
    expect(notes).toHaveLength(enigmatic.filter((m) => degrees.includes(m.degree)).length);
    const thick = notes.filter((n) => hasThickRing(n.ring));
    expect(thick).toHaveLength(1);
    expect(thick[0].ring).toBe('anchor');
    expect(thick[0].marker.degree).toBe(degrees[0]);
  });
});

describe('getFretboardDisplay: progression', () => {
  it('draws every chord’s tones in the key’s CAGED position and rings the current chord’s form', () => {
    // ii-V-I in the E shape (frets 0-4); F#m is the E-shape barre at fret 2
    const { notes, chordsByDegree } = display({ progressionNumerals: [2, 5, 1], caged: 'E', currentStep: 0 });
    expect(notes.every((n) => n.marker.fret <= 4)).toBe(true);
    expect(new Set(notes.map((n) => n.marker.degree))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7]));
    expect(chordsByDegree?.get(2)).toEqual([0, 1]); // F# is in F#m and B
    expect(positions(notes.filter((n) => n.ring === 'anchor'))).toEqual([[0, 2]]);
    expect(sorted(positions(notes.filter((n) => n.ring === 'shape')))).toEqual([[1, 4], [2, 4], [3, 2], [4, 2], [5, 2]]);
    expect(notes.filter((n) => n.ring !== 'plain')).toHaveLength(6); // no medium rings
  });

  it.each([
    [0, 0, [[0, 0], [1, 2], [2, 2], [3, 1], [4, 0], [5, 0]]], // open E
    [0, 1, [[1, 0], [2, 2], [3, 2], [4, 2], [5, 0]]], // open A
    [0, 2, [[1, 2], [2, 4], [3, 4], [4, 4], [5, 2]]], // B, A shape at fret 2
    [1, 0, [[3, 1], [4, 0], [5, 0]]], // G# B E
    [2, 1, [[0, 0], [1, 0], [2, 2], [3, 2], [4, 2], [5, 0]]], // A/E
    [2, 2, [[0, 2], [1, 2], [2, 4], [3, 4], [4, 4], [5, 2]]], // B/F#
  ] as [Inversion, number, number[][]][])(
    'I-IV-V in the E shape, inversion %i, step %i: each chord’s form stays in the position',
    (inversion, step, expected) => {
      const options = { progressionNumerals: I_IV_V, inversion, caged: 'E' as const, currentStep: step };
      expect(sorted(positions(ringed(options)))).toEqual(sorted(expected));
      expect(anchorOf(options)).toEqual([expected[0]]);
    }
  );

  it('moves with the CAGED shape', () => {
    // In the C shape (frets 4-8): F#m in the D shape, B in the G shape, E in the C shape
    const shapes = [0, 1, 2].map((currentStep) =>
      sorted(positions(ringed({ progressionNumerals: [2, 5, 1], caged: 'C', currentStep })))
    );
    expect(shapes).toEqual([
      sorted([[2, 4], [3, 6], [4, 7], [5, 5]]),
      sorted([[0, 7], [1, 6], [2, 4], [3, 4], [4, 4], [5, 7]]),
      sorted([[1, 7], [2, 6], [3, 4], [4, 5], [5, 4]]),
    ]);
    expect(display({ progressionNumerals: [2, 5, 1], caged: 'C', currentStep: 0 }).notes.every((n) => n.marker.fret >= 4 && n.marker.fret <= 8)).toBe(true);
  });

  it('draws and rings a form that reaches outside the position', () => {
    // B/D# in the E shape: D# on the 5th string at fret 6 and B on the 1st at 7 are past fret 4
    const { notes } = display({ progressionNumerals: I_IV_V, inversion: 1, caged: 'E', currentStep: 2 });
    expect(positions(notes.filter((n) => n.ring === 'anchor'))).toEqual([[1, 6]]);
    expect(sorted(positions(notes.filter((n) => n.marker.fret > 4)))).toEqual([[1, 6], [5, 7]]); // only the form's notes
  });

  it('rings four strings or more for tetrads, with every chord tone', () => {
    const thick = ringed({ chordSize: 4, progressionNumerals: [2, 5, 1], caged: 'E', currentStep: 0 });
    expect(thick.length).toBeGreaterThanOrEqual(4);
    expect(new Set(thick.map((n) => n.marker.degree))).toEqual(new Set([2, 4, 6, 1]));
  });

  it('with CAGED Off, draws the tones on the whole neck and rings the lowest close shape', () => {
    const { notes } = display({ progressionNumerals: I_IV_V, currentStep: 2 });
    expect(notes).toHaveLength(markers.length);
    expect(sorted(positions(notes.filter((n) => hasThickRing(n.ring))))).toEqual([[0, 7], [1, 6], [2, 4]]);
  });

  it('with no current chord, rings each chord’s lowest bass and haloes the position’s root', () => {
    const { notes } = display({ progressionNumerals: [2, 5, 1], caged: 'E', currentStep: null });
    expect(positions(notes.filter((n) => n.ring === 'anchor'))).toEqual([[0, 0]]); // the open low E
    expect(notes.filter((n) => n.ring === 'bass').length).toBeGreaterThan(0);
    expect(notes.some((n) => n.ring === 'shape')).toBe(false);
  });
});
