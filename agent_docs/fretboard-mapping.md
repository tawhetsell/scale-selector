# Fretboard Mapping

This document explains how tunings, fret positions and markers are computed and rendered. Behavior was verified on 2026-10-03, and the chord-shape rings on 2026-11-20; open issues are tracked in roadmap.md.

## Orientation (intentional)

- String index 0 is the lowest-pitched string (the low E on a 6-string), and it is drawn at the **bottom**.
- The highest-pitched string is drawn at the top. This mirrors a player's view looking down at the neck.
- A higher index means a higher pitch and a higher position on screen. Don't flip the drawing.

## Tuning Presets (tunings.ts)

`getTuningPreset(strings, dropTuning)` returns the open strings as MIDI note numbers, lowest (thickest) string first:

| Strings | MIDI | Notes |
|---------|------|-------|
| 6 | [40, 45, 50, 55, 59, 64] | E2 A2 D3 G3 B3 E4 |
| 7 | [35, 40, 45, 50, 55, 59, 64] | B1 + 6-string |
| 8 | [30, 35, 40, 45, 50, 55, 59, 64] | F#1 B1 + 6-string |
| 9 | [25, 30, 35, 40, 45, 50, 55, 59, 64] | C#1 F#1 B1 + 6-string |

The UI offers 6, 7 and 8 strings; the 9-string preset exists but isn't exposed.

**Drop tuning**: if `dropTuning=true`, the lowest string is lowered by 2 semitones (e.g. 40 → 38, E2 → D2).

MIDI numbers carry the octave, so notes on different strings can be compared by pitch. The pitch class is `normalizePc(midi)`.

## Fret Map Computation (theory.ts)

`computeFretMap(openMidi, maxFrets, rootPc, intervals)` generates all markers:

1. Build a `Set` of the scale's pitch classes with `scaleSet(rootPc, intervals)`.
2. For each string (index `sIdx`) and fret (0 to maxFrets):
   - Compute `midi = openMidi[sIdx] + fret` and `pc = normalizePc(midi)`.
   - If `pc` is in the scale set, create a marker.

**Marker interface**:
```ts
type Marker = {
  stringIndex: number;  // 0 = lowest-pitched string, drawn at the bottom
  fret: number;         // 0 = open string
  pc: number;           // pitch class 0-11
  degree: number;       // scale degree 1-7 (or more)
  midi: number;         // actual pitch
};
```

`pcToDegree(pc, rootPc, intervals)` finds which scale degree a pitch class corresponds to. It returns 0 if the pitch class isn't in the scale.

## Which Markers Are Drawn (Fretboard.tsx)

Fretboard calls `getFretboardDisplay()` (lib/music/fretboardDisplay.ts). It returns the notes to draw, each with its ring (`plain`, `accent`, `bass`, `shape` or `anchor`), and which progression chords contain each degree. Rings are described in ui-modes.md.

- **Scale mode:** all markers; degree 1 gets the medium ring. With a CAGED shape, markers outside the key's position in that shape are faded, and the key's chord in that shape (`cagedForm()` of the tonic triad) is shown in it: the halo on its root, the medium ring on its other notes.
- **Single chord:** every marker of the chord across the whole neck. With a CAGED shape, the chord's own form in that shape is ringed and the tones outside its position are faded; with Off, the lowest close shape (lowest bass, nearest the nut on a unison).
- **Progression:**
  - With a CAGED shape, shows the tones of every chord inside the key's position in that shape; with Off, on the whole neck.
  - The current chord's form is ringed: of all five shapes and every place on the neck, the one with the fewest frets outside the key's position, then the chosen shape itself, then the lowest bass. So the hand stays in one area while the chords change (ii-V-I in E, E shape: F#m as the E-shape barre at fret 2, B as the A shape at fret 2, E open). Notes of it outside the position are drawn too. With Off, the lowest close shape.
  - With no current chord (no legend), each chord's bass ring goes on `findLowestMarker()` among the shown markers instead.

## Chord Shape Finding (voicings.ts)

`findChordShapes(markers, chordDegrees, bassDegree, maxSpan = 4)` returns playable shapes. Each shape:
- starts from a marker with the bass degree;
- adds one note on each next *higher-pitched* string (`stringIndex + 1`, `+ 2`, …);
- keeps every note above the bass in pitch (`midi > bass.midi`) and the whole shape within a 4-fret span;
- must contain every chord degree.

A depth-first search keeps the smallest-span shape for each bass marker, so there is at most one shape per bass note. With 12 frets, E major triads give one shape per string set for each inversion.

**Inversion → bass degree**: `getChordDegrees(..., inversion)[0]`. Root = root, 1st = 3rd, 2nd = 5th, 3rd = 7th (tetrads only).

## CAGED (caged.ts)

The CAGED menu picks one of five shapes, named after the open chords C, A, G, E and D. Going up the neck they join up in that order. Everything is defined in standard tuning on the top six strings, relative to the root's fret `r` on the shape's root string, and moved onto the real strings by pitch: a dropped string's frets are two higher, and strings below the 6th follow the 6th.

| Shape | Root string | Major form, strings 6→1 | Scale position (every string) |
|---|---|---|---|
| C | 5th | r-3, r, r-1, r-3, r-2, r-3 | r-3 … r+1 |
| A | 5th | r, r, r+2, r+2, r+2, r | r-1 … r+3 |
| G | 6th | r, r-1, r-3, r-3, r-3, r | r-4 … r |
| E | 6th | r, r+2, r+2, r+1, r, r | r-1 … r+3 |
| D | 4th | r+2, r, r, r+2, r+3, r+2 | r-1 … r+3 |

- **Where it goes** (`cagedPositions()`): every `r` for the root's pitch class whose whole form lies between the nut and the last fret, lowest first; with none, the one with the fewest frets off the neck (F in the G shape on 12 frets: fret 13). The display uses the first.
- **The position** (`cagedBox()`): five frets on each string, so every pitch in it is reachable. A box that would reach past the nut starts at the nut instead (E in the E shape: frets 0–4).
- **The chord's form** (`cagedForm()`): on each of the top six strings, the chord tone nearest the form's usual fret, within two frets (that's how minor, diminished and other qualities fit the major table). A tetrad's missing seventh takes the place of a doubled note where that moves least, never the lowest note of the bass degree. Then the strings below the first note of VOICE's bass degree are dropped, which is how the shape is played in that inversion (C shape, 1st inversion: 0 3 2 0 1 0). If what's left isn't the whole chord (E/G# in the A shape), there's no form, and the close shape (`findChordShapes()`) nearest the position is ringed instead.
- Examples in C major: C shape x 3 2 0 1 0, A shape x 3 5 5 5 3, G shape 8 7 5 5 5 8, E shape 8 10 10 9 8 8, D shape x x 10 12 13 12; Cmaj7 C shape x 3 2 0 0 0; G7 G shape 3 2 0 0 0 1.

## Picking a Close Shape (fretboardDisplay.ts)

`findChordShape(markers, chordDegrees, window)` (CAGED Off and the fallbacks above use it or the same ordering) picks one close shape for a chord (`chordDegrees[0]` is VOICE's bass degree). It's built on `findChordShapes()`, which it doesn't change:
1. **Inside the window:** among the shapes found using only the window's markers, the one with the lowest-pitched bass; on a unison, the lower string.
2. **Nearest outside:** if none fits, among the shapes on the whole neck, the fewest total frets outside the window (summed over its notes), then the lowest bass, then the lower string.
3. **No shape anywhere** (only G Enigmatic tetrads in Drop tuning, degree 2 in 1st inversion and degree 7 in 2nd): just the lowest bass note in the window, or else anywhere.

The display itself calls it without a window, behind its own `lowestShape()` ordering (lowest bass, then nearest the nut). `getPositionWindow()` (voicings.ts) is no longer used by the display since CAGED replaced STRING (2026-12-23), but stays for the fixtures and tests.

## Bass Notes and Anchor (progression with no current chord)

The legend always has a current chord, so this only applies to a progression without a legend (fewer than 2 chords; no current list has one):
- `findLowestMarker(markers, degree)` returns the marker with the lowest `midi`; on a unison, the lower string wins.
- Each chord's bass degree, after inversion, gets one thick ring on its lowest instance among the shown markers.
- The root the CAGED position is built on (degree 1 on the shape's root string, inside the position) gets a thick ring and a halo.

## Rendering (SVG)

- **Strings:** horizontal lines, `stringGap = 28` units apart.
- **Frets:** `fretWidth` is 68 for 12 frets and 48 for 24. Every 12th fret line is brighter.
- **Open strings:** open-string markers sit to the left of the nut (`openSpacing`).
- **Nut:** a white bar at fret 0.
- **Inlays:** dots below the strings at frets 3, 5, 7, 9, 12 (double), 15, 17, 19, 21 and 24 (double). The full-screen view adds the same row above the strings.
- **Markers:** circles (radius 11, or 12 with a thick ring) labeled with the spelled note name or the degree label.
  - Each marker is a `g.fret-marker`; clicking it plays the note at its real pitch (`playNote(marker.midi)`, see ui-modes.md).
  - Markers grow slightly while pressed.
- **Labels:** no string names or fret numbers are drawn.

Marker positions:
```ts
const fretX = (fret) => nutX + fret * fretWidth;
const stringY = (sIdx) => padding + (strings - 1 - sIdx) * stringGap;
```

`stringY` puts index 0 (the lowest pitch) at the bottom. The SVG scales with `width: 100%`; its dimensions are viewBox units, not pixels. In the full-screen view, `fitToContainer` makes Fretboard watch its container with a ResizeObserver and widen `stringGap` (28 → at most 64 when the container is under 900px wide, 48 otherwise) so the board's shape matches the free space; markers, labels and the anchor halo scale with it (up to 1.8×, or 1.5× on the 24-fret neck). It also gives the fret dots a 24-unit gutter both below and above the strings (16 below and none above on the normal page), so the board is even top and bottom. The SVG also gets `height: 100%`, so it still shrinks to fit when space is short.

## File References
- `src/lib/music/tunings.ts` — tuning presets (MIDI), drop tuning
- `src/lib/music/theory.ts` — computeFretMap(), scaleSet(), pcToDegree()
- `src/lib/music/voicings.ts` — findChordShapes(), getPositionWindow(), findLowestMarker(), getChordVoicingMidi()
- `src/lib/music/voicings.test.ts` — shape, window, bass and voicing tests
- `src/lib/music/caged.ts` — CAGED shapes, positions and chord forms
- `src/lib/music/caged.test.ts` — CAGED form and position tests
- `src/lib/music/fretboardDisplay.ts` — `findChordShape()` and `getFretboardDisplay()`: drawn notes and rings
- `src/lib/music/fretboardDisplay.test.ts` — shape rule and ring tests (E major cases shared with the iOS port)
- `src/components/Fretboard/Fretboard.tsx` — marker selection, rings, SVG rendering
