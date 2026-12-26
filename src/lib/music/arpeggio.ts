import { getChordDegrees } from './chords';
import { getFretboardDisplay, markerKey, type FretboardDisplayOptions } from './fretboardDisplay';
import { normalizePc } from './notes';
import type { Marker } from './theory';

// The arpeggiator's notes, and the one place on the fretboard each is played. The iOS app has the
// same rules in ScaleKit's Arpeggio.swift, checked against this file through the fixtures.

/** The order the arpeggiator plays the notes in. Its button steps through these. */
export type ArpeggioPattern = 'up' | 'down' | 'upDown' | 'random';
export const ARPEGGIO_PATTERNS: ArpeggioPattern[] = ['up', 'down', 'upDown', 'random'];

/** How long each note is, as a note value at the metronome's tempo. */
export type ArpeggioRate = 'quarter' | 'eighth' | 'eighthTriplet' | 'sixteenth';
export const ARPEGGIO_RATES: ArpeggioRate[] = ['quarter', 'eighth', 'eighthTriplet', 'sixteenth'];
export const NOTES_PER_BEAT: Record<ArpeggioRate, number> = { quarter: 1, eighth: 2, eighthTriplet: 3, sixteenth: 4 };

/** The item after this one, from the last back round to the first. */
export const after = <T>(items: T[], item: T): T => items[(items.indexOf(item) + 1) % items.length];

/** The lowest note an arpeggio starts from: C3. */
const FLOOR = 48;

/** One note of an arpeggio and where on the fretboard it is played (null on the piano). */
export type ArpeggioNote = { midi: number; marker: Marker | null };

/**
 * Notes given lowest first, in the order the pattern plays them. Up-and-down doesn't repeat the top
 * and bottom notes. Random keeps them in order: the player picks from them as it goes.
 */
export function arpeggioOrder<T>(notes: T[], pattern: ArpeggioPattern): T[] {
  if (pattern === 'down') return [...notes].reverse();
  if (pattern === 'upDown' && notes.length > 2) return [...notes, ...notes.slice(1, -1).reverse()];
  return notes;
}

/** Pitch classes stacked upwards from FLOOR, with the first again an octave up on top: C E G C'. */
export function stackedUpwards(pitchClasses: number[]): number[] {
  if (pitchClasses.length === 0) return [];
  const notes = [FLOOR + normalizePc(pitchClasses[0] - FLOOR)];
  for (const pc of pitchClasses.slice(1)) {
    const previous = notes[notes.length - 1];
    notes.push(previous + normalizePc(pc - previous));
  }
  return [...notes, notes[0] + 12];
}

export type ArpeggioOptions = Omit<FretboardDisplayOptions, 'scaleLength' | 'currentStep'> & { intervals: number[] };

/** The notes from C3 up, one list per chord: each of the progression's, the chosen chord, or the scale. */
export function stackedNotes(
  options: Pick<ArpeggioOptions, 'rootPc' | 'intervals' | 'chordSize' | 'chordRootDegree' | 'progressionNumerals' | 'inversion'>
): number[][] {
  const { rootPc, intervals, chordSize, chordRootDegree, progressionNumerals, inversion } = options;
  const pitchClass = (degree: number) => normalizePc(rootPc + intervals[degree - 1]);
  if (chordSize === null) return [stackedUpwards(intervals.map((_, i) => pitchClass(i + 1)))];
  const roots = progressionNumerals && progressionNumerals.length >= 2 ? progressionNumerals : [chordRootDegree];
  return roots.map((root) => stackedUpwards(getChordDegrees(intervals.length, root, chordSize, inversion).map(pitchClass)));
}

type Way = { path: { midi: number; marker: Marker }[]; cost: number };

/** The cheapest way to play the notes in turn, one place each. */
function findPath(notes: number[], places: { marker: Marker; cost: number }[]): Way | null {
  let ways: Way[] = [{ path: [], cost: 0 }];
  for (const midi of notes) {
    let options = places.filter((p) => p.marker.midi === midi);
    if (options.length === 0) {
      // Not shown at this pitch: the same note in another octave stands in for it
      options = places.filter((p) => p.marker.pc === normalizePc(midi)).map((p) => ({ ...p, cost: p.cost + 3 }));
    }
    if (options.length === 0) return null;
    ways = options.map((option) => {
      let best: Way | null = null;
      for (const way of ways) {
        const last = way.path[way.path.length - 1]?.marker;
        // An open string needs no finger, so going to or from one is hardly a move
        const move = !last ? 0 : last.fret === 0 || option.marker.fret === 0 ? 1 : Math.abs(last.fret - option.marker.fret);
        const cost = way.cost + option.cost + 0.1 * move;
        if (!best || cost < best.cost) best = { path: way.path, cost };
      }
      return { path: [...best!.path, { midi, marker: option.marker }], cost: best!.cost };
    });
  }
  return ways.reduce((a, b) => (b.cost < a.cost ? b : a));
}

/**
 * Each chord's notes with the place each is played on the guitar. A pitch can be on several strings,
 * so this picks one: in the ringed shape or the CAGED position where it can, and with little movement
 * of the hand from note to note. The notes move by an octave when that puts more of them there.
 */
export function guitarArpeggio(options: ArpeggioOptions): ArpeggioNote[][] {
  return stackedNotes(options).map((notes, index) => {
    const display = getFretboardDisplay({
      ...options,
      scaleLength: options.intervals.length,
      currentStep: options.progressionNumerals && options.progressionNumerals.length >= 2 ? index : null,
    });
    const shape = new Set(
      options.chordSize === null
        ? []
        : display.notes.filter((n) => n.ring === 'shape' || n.ring === 'anchor').map((n) => markerKey(n.marker))
    );
    // How far a place is from where the player is looking
    const places = display.notes.map(({ marker, faded }) => ({
      marker,
      cost: (faded ? 5 : shape.size === 0 || shape.has(markerKey(marker)) ? 0 : 0.6) + 0.02 * marker.fret,
    }));
    let best: Way = { path: [], cost: Infinity };
    for (const shift of [0, -12, 12]) {
      const found = findPath(notes.map((n) => n + shift), places);
      const cost = found ? found.cost + (shift === 0 ? 0 : 1) : Infinity;
      if (found && cost < best.cost) best = { path: found.path, cost };
    }
    return best.path;
  });
}

/** The notes on the piano, which stay at C3 and up. */
export function pianoArpeggio(options: Parameters<typeof stackedNotes>[0]): ArpeggioNote[][] {
  return stackedNotes(options).map((notes) => notes.map((midi) => ({ midi, marker: null })));
}
