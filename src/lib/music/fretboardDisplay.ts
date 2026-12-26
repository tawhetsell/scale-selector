import { getChordDegrees, type ChordSize, type Inversion } from './chords';
import type { Marker } from './theory';
import {
  CAGED_SHAPES,
  cagedForm,
  cagedPositions,
  cagedRootStringIndex,
  fretsOutsideCagedBox,
  isInCagedBox,
  type CagedPosition,
  type CagedShape,
} from './caged';
import { normalizePc } from './notes';
import { findChordShapes, findLowestMarker, type FretWindow } from './voicings';

/** The ring drawn around a fretboard note. */
export type FretRing =
  | 'plain' // the usual thin outline
  | 'accent' // medium ring: scale degree 1 in scale mode; with a CAGED shape, the key chord's notes in it
  | 'bass' // thick ring: each chord's lowest bass note in the position (progression with no current chord)
  | 'shape' // thick ring: one of the other notes of the shape to play
  | 'anchor'; // thick ring and halo: the shape's bass note, or the root the CAGED position is built on

/** faded: outside the CAGED position (drawn dimmer). */
export type FretNote = { marker: Marker; ring: FretRing; faded?: boolean };

export type FretboardDisplayOptions = {
  markers: Marker[]; // the whole fret map (computeFretMap)
  openStrings: number[]; // open-string MIDI notes, lowest string first
  rootPc: number; // the key
  scaleLength: number;
  maxFrets: number;
  chordSize: ChordSize | null; // null = scale mode
  chordRootDegree: number; // the chord shown when no progression is active
  progressionNumerals: number[] | null;
  inversion: Inversion;
  caged: CagedShape | null; // the CAGED menu: null (Off) = the whole neck
  currentStep: number | null; // the progression legend's current chord
};

export type FretboardDisplay = {
  notes: FretNote[]; // in drawing order
  chordsByDegree: Map<number, number[]> | null; // progression: the chords (by index) containing each degree
};

export const markerKey = (m: Marker) => `${m.stringIndex}:${m.fret}`;

const isInWindow = (window: FretWindow | null) => (m: Marker) =>
  !window || (m.fret >= window.minFret && m.fret <= window.maxFret);

/** Frets the marker sits outside the window (0 inside it). */
const fretsOutside = (window: FretWindow, m: Marker) =>
  Math.max(0, window.minFret - m.fret, m.fret - window.maxFret);

/** Sort key comparison: the first differing entry decides. */
function compareKeys(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function minBy<T>(items: T[], key: (item: T) => number[]): T | null {
  let best: T | null = null;
  let bestKey: number[] = [];
  for (const item of items) {
    const k = key(item);
    if (best === null || compareKeys(k, bestKey) < 0) {
      best = item;
      bestKey = k;
    }
  }
  return best;
}

/**
 * The chord's shape to play, bass note first (chordDegrees[0] is the bass degree):
 * - inside the position, the playable shape with the lowest-pitched bass (on a unison, the lower string);
 * - with none there, the nearest shape on the neck: fewest frets outside the position, then bass pitch,
 *   then string;
 * - with no playable shape at all, just the lowest bass note in the position, or else anywhere.
 * Returns null only when the chord's bass degree isn't on the neck.
 */
export function findChordShape(markers: Marker[], chordDegrees: number[], window: FretWindow | null): Marker[] | null {
  const bassDegree = chordDegrees[0];
  const tones = markers.filter((m) => chordDegrees.includes(m.degree));
  const windowTones = tones.filter(isInWindow(window));
  const byBass = (shape: Marker[]) => [shape[0].midi, shape[0].stringIndex];

  const inside = minBy(findChordShapes(windowTones, chordDegrees, bassDegree), byBass);
  if (inside) return inside;

  if (window) {
    const nearest = minBy(findChordShapes(tones, chordDegrees, bassDegree), (shape) => [
      shape.reduce((sum, m) => sum + fretsOutside(window, m), 0),
      ...byBass(shape),
    ]);
    if (nearest) return nearest;
  }

  const bass = findLowestMarker(windowTones, bassDegree) ?? findLowestMarker(tones, bassDegree);
  return bass ? [bass] : null;
}

/** Ring every note: the shape's bass gets the anchor ring, its other notes the shape ring, the rest plain. */
function ringShape(markers: Marker[], shape: Marker[] | null): FretNote[] {
  const bassKey = shape ? markerKey(shape[0]) : null;
  const shapeKeys = new Set((shape ?? []).map(markerKey));
  return markers.map((marker) => {
    const key = markerKey(marker);
    return { marker, ring: key === bassKey ? 'anchor' : shapeKeys.has(key) ? 'shape' : 'plain' };
  });
}

/** With CAGED Off: the playable shape with the lowest bass, nearest the nut on a unison. */
function lowestShape(markers: Marker[], chordDegrees: number[]): Marker[] | null {
  return (
    minBy(findChordShapes(markers, chordDegrees, chordDegrees[0]), (shape) => [
      shape[0].midi,
      Math.max(...shape.map((m) => m.fret)),
    ]) ?? findChordShape(markers, chordDegrees, null)
  );
}

/** The chord root's pitch class: the scale's pitch classes come from the markers. */
function pcOfDegree(markers: Marker[], degree: number): number | null {
  return markers.find((m) => m.degree === degree)?.pc ?? null;
}

/**
 * For an inversion no CAGED form fits: the close shape (findChordShapes) nearest the position,
 * fewest frets outside it first, then the lowest bass.
 */
function closeShapeNear(position: CagedPosition, markers: Marker[], chordDegrees: number[]): Marker[] | null {
  return minBy(findChordShapes(markers, chordDegrees, chordDegrees[0]), (shape) => [
    shape.reduce((sum, m) => sum + fretsOutsideCagedBox(position, m), 0),
    shape[0].midi,
  ]);
}

/** The chord's form in the given CAGED shape, at the lowest place on the neck it fits. */
function formInShape(options: FretboardDisplayOptions, shape: CagedShape, chordDegrees: number[], rootDegree: number) {
  const pc = pcOfDegree(options.markers, rootDegree);
  if (pc === null) return null;
  const [position] = cagedPositions(shape, pc, options.openStrings, options.maxFrets);
  const form = cagedForm(position, options.markers, chordDegrees) ?? closeShapeNear(position, options.markers, chordDegrees);
  return { position, form };
}

/**
 * In a progression, the form that stays in the key's position: of every CAGED shape and every place
 * for it, the one with the fewest frets outside the position, then the chosen shape itself, then the
 * lowest bass.
 */
function formInArea(options: FretboardDisplayOptions, area: CagedPosition, chordDegrees: number[], rootDegree: number) {
  const pc = pcOfDegree(options.markers, rootDegree);
  if (pc === null) return null;
  let best: { form: Marker[]; key: number[] } | null = null;
  for (const shape of CAGED_SHAPES) {
    for (const position of cagedPositions(shape, pc, options.openStrings, options.maxFrets)) {
      const form = cagedForm(position, options.markers, chordDegrees);
      if (!form) continue;
      const key = [
        form.reduce((sum, m) => sum + fretsOutsideCagedBox(area, m), 0),
        shape === area.shape ? 0 : 1,
        form[0].midi,
      ];
      if (!best || compareKeys(key, best.key) < 0) best = { form, key };
    }
  }
  return best?.form ?? closeShapeNear(area, options.markers, chordDegrees);
}

/**
 * The key's own triad as scale degrees: stacked thirds in a 7-note scale; otherwise the root with
 * whichever third (major, else minor) and fifth (perfect, else diminished, else augmented) the
 * scale has, so pentatonic and blues scales get one too.
 */
function tonicTriad(markers: Marker[], rootPc: number, scaleLength: number): number[] {
  if (scaleLength === 7) return getChordDegrees(7, 1, 3, 0);
  const degreeAt = (interval: number) => markers.find((m) => normalizePc(m.pc - rootPc) === interval)?.degree;
  const third = degreeAt(4) ?? degreeAt(3);
  const fifth = degreeAt(7) ?? degreeAt(6) ?? degreeAt(8);
  return [1, ...[third, fifth].filter((d): d is number => d !== undefined)];
}

/** The marker the CAGED position is built on: its root on the shape's root string. */
function positionRoot(markers: Marker[], position: CagedPosition): Marker | undefined {
  const stringIndex = cagedRootStringIndex(position.shape, position.openStrings.length);
  return markers.find((m) => m.stringIndex === stringIndex && isInCagedBox(position)(m) && m.degree === 1);
}

/**
 * Which notes the fretboard draws and which ring each gets.
 * - CAGED Off: scale mode shows every scale note (degree 1 gets the medium ring); a single chord every
 *   chord tone, with the lowest playable close shape ringed (nearest the nut on a unison); a progression every chord's
 *   tones on the whole neck, with the current chord's lowest shape ringed.
 * - A CAGED shape: scale mode fades the notes outside the key's position in that shape and shows the
 *   key's chord in that shape inside it (halo on its root, medium rings on its other notes). A single chord rings its own form in that shape and fades the
 *   tones outside it. A progression shows every chord's tones in the key's position and rings, for
 *   the current chord, the form that stays in it (any shape).
 * - Progression with no current chord: each chord's lowest bass note gets a thick ring.
 */
export function getFretboardDisplay(options: FretboardDisplayOptions): FretboardDisplay {
  const { markers, rootPc, scaleLength, chordSize, chordRootDegree, progressionNumerals, inversion, caged, currentStep } = options;
  const keyPosition = caged ? cagedPositions(caged, normalizePc(rootPc), options.openStrings, options.maxFrets)[0] : null;
  const inKeyBox = keyPosition ? isInCagedBox(keyPosition) : () => true;

  if (chordSize === null) {
    if (!keyPosition) {
      return {
        notes: markers.map((marker) => ({ marker, ring: marker.degree === 1 ? 'accent' : 'plain' })),
        chordsByDegree: null,
      };
    }
    // The key's chord in this shape, which the position is built around: its root gets the halo
    // and its other notes the medium ring
    const form = cagedForm(keyPosition, markers, tonicTriad(markers, rootPc, scaleLength));
    const root = form?.[0] ?? positionRoot(markers, keyPosition);
    const formKeys = new Set((form ?? []).map(markerKey));
    return {
      notes: markers.map((marker) => ({
        marker,
        ring: marker === root ? 'anchor' : formKeys.has(markerKey(marker)) ? 'accent' : 'plain',
        faded: !inKeyBox(marker) && marker !== root && !formKeys.has(markerKey(marker)),
      })),
      chordsByDegree: null,
    };
  }

  if (progressionNumerals === null) {
    const degrees = getChordDegrees(scaleLength, chordRootDegree, chordSize, inversion);
    const tones = markers.filter((m) => degrees.includes(m.degree));
    const found = caged ? formInShape(options, caged, degrees, chordRootDegree) : null;
    const shape = found?.form ?? lowestShape(tones, degrees);
    const inBox = found ? isInCagedBox(found.position) : () => true;
    return {
      notes: ringShape(tones, shape).map((note) => ({ ...note, faded: note.ring === 'plain' && !inBox(note.marker) })),
      chordsByDegree: null,
    };
  }

  const chords = progressionNumerals.map((root) => getChordDegrees(scaleLength, root, chordSize, inversion));
  const chordsByDegree = new Map<number, number[]>();
  chords.forEach((degrees, chordIndex) => {
    for (const degree of degrees) {
      chordsByDegree.set(degree, [...(chordsByDegree.get(degree) ?? []), chordIndex]);
    }
  });
  const shown = markers.filter((m) => chordsByDegree.has(m.degree) && inKeyBox(m));

  if (currentStep !== null && currentStep >= 0 && currentStep < chords.length) {
    const degrees = chords[currentStep];
    const shape =
      (keyPosition ? formInArea(options, keyPosition, degrees, progressionNumerals[currentStep]) : null) ??
      lowestShape(markers, degrees);
    const drawn = new Set(shown.map(markerKey));
    const extra = (shape ?? []).filter((m) => !drawn.has(markerKey(m)));
    return { notes: ringShape([...shown, ...extra], shape), chordsByDegree };
  }

  // No current chord (a progression without a legend)
  const bassKeys = new Set(
    chords.map((degrees) => findLowestMarker(shown, degrees[0])).filter((m): m is Marker => m !== null).map(markerKey)
  );
  const anchor = keyPosition ? positionRoot(shown, keyPosition) : undefined;
  return {
    notes: shown.map((marker) => {
      const ring: FretRing =
        marker === anchor ? 'anchor' : bassKeys.has(markerKey(marker)) ? 'bass' : marker.degree === 1 ? 'accent' : 'plain';
      return { marker, ring };
    }),
    chordsByDegree,
  };
}

/** Rings drawn thick (stroke 3, radius 12). */
export const hasThickRing = (ring: FretRing) => ring === 'bass' || ring === 'shape' || ring === 'anchor';
