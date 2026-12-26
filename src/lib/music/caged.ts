import { normalizePc } from './notes';
import type { Marker } from './theory';

/**
 * The CAGED system: five chord shapes, named after the open chords C, A, G, E and D, that can be
 * moved up the neck. Going up the neck they join up in that order (C, A, G, E, D, then C again),
 * and each has a scale position (a box of five frets) around it.
 *
 * Everything here is worked out in standard tuning on the top six strings and then moved onto
 * the real strings by pitch, so drop tuning and 7- or 8-string guitars get the same shapes.
 */
export type CagedShape = 'C' | 'A' | 'G' | 'E' | 'D';

/** In the order they join up going up the neck. */
export const CAGED_SHAPES: CagedShape[] = ['C', 'A', 'G', 'E', 'D'];

/** The string (guitar numbering: 6 = low E) each shape's root sits on. */
export const CAGED_ROOT_STRING: Record<CagedShape, number> = { C: 5, A: 5, G: 6, E: 6, D: 4 };

/**
 * Frets of the major chord form on strings 6 to 1, relative to the root's fret on the root
 * string. C shape at fret 3 (open C): 0 3 2 0 1 0; E shape at 0 (open E): 0 2 2 1 0 0.
 * Notes below the bass are left out later, so the 6th string of the C, A and D shapes only
 * sounds in an inversion that puts its note in the bass.
 */
const FORM: Record<CagedShape, number[]> = {
  C: [-3, 0, -1, -3, -2, -3],
  A: [0, 0, 2, 2, 2, 0],
  G: [0, -1, -3, -3, -3, 0],
  E: [0, 2, 2, 1, 0, 0],
  D: [2, 0, 0, 2, 3, 2],
};

/** The scale position: frets from root + lo to root + hi, on every string. */
const BOX: Record<CagedShape, [number, number]> = { C: [-3, 1], A: [-1, 3], G: [-4, 0], E: [-1, 3], D: [-1, 3] };

/** How far a form note may sit from its usual fret (a minor third is one fret lower, and so on). */
const REACH = 2;

/** Open-string pitch in standard tuning for a guitar string number (1 = high E; 7 = low B, 8 = low F#). */
function standardOpen(stringNumber: number): number {
  const top6 = [64, 59, 55, 50, 45, 40];
  return stringNumber <= 6 ? top6[stringNumber - 1] : 40 - 5 * (stringNumber - 6);
}

/** A shape placed on the neck: the root's fret on the root string in standard tuning. */
export type CagedPosition = {
  shape: CagedShape;
  rootFret: number;
  openStrings: number[]; // lowest string first
};

/** How many frets the real string is tuned below standard (2 for the dropped string). */
const shiftOf = (openStrings: number[], stringIndex: number) =>
  standardOpen(openStrings.length - stringIndex) - openStrings[stringIndex];

/** The form's usual fret on a string; strings below the 6th follow the 6th. */
function formFret(position: CagedPosition, stringIndex: number): number {
  const stringNumber = Math.min(position.openStrings.length - stringIndex, 6);
  return position.rootFret + FORM[position.shape][6 - stringNumber] + shiftOf(position.openStrings, stringIndex);
}

/** The scale position's frets on a string: five frets, moved up to start at the nut if it would reach past it. */
export function cagedBox(position: CagedPosition, stringIndex: number): { minFret: number; maxFret: number } {
  const [lo, hi] = BOX[position.shape];
  const minFret = position.rootFret + lo + shiftOf(position.openStrings, stringIndex);
  const start = Math.max(0, minFret);
  return { minFret: start, maxFret: start + hi - lo };
}

export const isInCagedBox = (position: CagedPosition) => (m: Marker) => {
  const box = cagedBox(position, m.stringIndex);
  return m.fret >= box.minFret && m.fret <= box.maxFret;
};

/** Frets the marker sits outside the scale position (0 inside it). */
export function fretsOutsideCagedBox(position: CagedPosition, m: Marker): number {
  const box = cagedBox(position, m.stringIndex);
  return Math.max(0, box.minFret - m.fret, m.fret - box.maxFret);
}

/** The real string index of the shape's root string. */
export const cagedRootStringIndex = (shape: CagedShape, strings: number) => strings - CAGED_ROOT_STRING[shape];

/**
 * Every place on the neck the shape can go for a root pitch class, lowest first: those whose
 * whole form fits between the nut and the last fret. With none fitting, the one that comes
 * closest (fewest frets off the neck), so a short neck still shows what it can.
 */
export function cagedPositions(shape: CagedShape, rootPc: number, openStrings: number[], maxFrets: number): CagedPosition[] {
  const first = normalizePc(rootPc - standardOpen(CAGED_ROOT_STRING[shape]));
  const all: CagedPosition[] = [];
  for (let rootFret = first; rootFret <= maxFrets + 12; rootFret += 12) all.push({ shape, rootFret, openStrings });
  const overflow = (position: CagedPosition) =>
    openStrings.reduce((sum, _, i) => {
      const fret = formFret(position, i);
      return sum + Math.max(0, -fret, fret - maxFrets);
    }, 0);
  const fitting = all.filter((p) => overflow(p) === 0);
  if (fitting.length > 0) return fitting;
  return [all.reduce((a, b) => (overflow(b) < overflow(a) ? b : a))];
}

/**
 * The chord's form in this position, bass note first and then up the strings. Only the top six
 * strings are used (lower strings of a 7- or 8-string are left out, as CAGED is a six-string
 * system). On each string, the chord tone nearest the form's usual fret (within two frets; lower
 * fret on a tie). Any chord tone still missing (a tetrad's seventh, say) takes the place of a
 * doubled note, where that moves least (lower string on a tie), but never the lowest note of the
 * bass degree. Then strings below that note are left out, which is how the shape is played in
 * that inversion.
 * Returns null if what's left isn't the whole chord (some inversions don't fit a shape).
 */
export function cagedForm(position: CagedPosition, markers: Marker[], chordDegrees: number[]): Marker[] | null {
  const strings = position.openStrings.length;
  const tones = markers.filter((m) => chordDegrees.includes(m.degree));
  const near = (stringIndex: number, degree: number | null) =>
    tones
      .filter((m) => m.stringIndex === stringIndex && (degree === null || m.degree === degree))
      .map((m) => ({ m, distance: Math.abs(m.fret - formFret(position, stringIndex)) }))
      .filter(({ distance }) => distance <= REACH)
      .sort((a, b) => a.distance - b.distance || a.m.fret - b.m.fret);

  const lowest = Math.max(0, strings - 6);
  const form: (Marker | null)[] = [];
  for (let s = 0; s < strings; s++) form.push(s < lowest ? null : (near(s, null)[0]?.m ?? null));
  const bassIndex = () => form.findIndex((m) => m?.degree === chordDegrees[0]);

  for (const degree of chordDegrees) {
    if (form.some((m) => m?.degree === degree)) continue;
    let best: { stringIndex: number; m: Marker; distance: number } | null = null;
    for (let s = lowest; s < strings; s++) {
      const current = form[s];
      if (current && form.filter((m) => m?.degree === current.degree).length < 2) continue; // its only one
      if (s === bassIndex()) continue;
      const candidate = near(s, degree)[0];
      if (candidate && (!best || candidate.distance < best.distance)) best = { stringIndex: s, ...candidate };
    }
    if (best) form[best.stringIndex] = best.m;
  }

  const at = bassIndex();
  if (at < 0) return null;
  const notes = form.slice(at).filter((m): m is Marker => m !== null);
  return chordDegrees.every((d) => notes.some((m) => m.degree === d)) ? notes : null;
}

/** The menu's name for a shape, with its root string: "E (6th)". */
export const cagedLabel = (shape: CagedShape) => `${shape} (${CAGED_ROOT_STRING[shape]}th)`;

/** The next choice for a one-tap button: Off, then C, A, G, E, D, then Off again. */
export function nextCaged(shape: CagedShape | null): CagedShape | null {
  if (shape === null) return CAGED_SHAPES[0];
  const index = CAGED_SHAPES.indexOf(shape);
  return index === CAGED_SHAPES.length - 1 ? null : CAGED_SHAPES[index + 1];
}
