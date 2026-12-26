import { useEffect, useMemo, useRef, useState } from 'react';
import type { Marker } from '../../lib/music/theory';
import { pcToName } from '../../lib/music/notes';
import type { ChordSize, Inversion } from '../../lib/music/chords';
import type { CagedShape } from '../../lib/music/caged';
import { getFretboardDisplay, hasThickRing } from '../../lib/music/fretboardDisplay';
import { getScaleDegreeColors, pickTextColor } from '../../lib/music/colors';
import { SCALES, formatDegreeLabel } from '../../lib/music/scales';
import { playNote } from '../../lib/audio/synth';

type LabelMode = 'degree' | 'letters';
type ColorMode = 'mono' | 'color';
type ScaleId = keyof typeof SCALES;

type Props = {
  openStrings: number[]; // open-string MIDI notes, lowest string first
  maxFrets: number;
  rootPc: number;
  markers: Marker[]; // the whole fret map
  intervals: number[];
  scaleId: ScaleId;
  degreeNames: string[]; // spelled note name for each scale degree
  labelMode: LabelMode;
  colorMode: ColorMode;
  chordSize: ChordSize | null; // null = scale mode
  chordRootDegree: number; // the chord shown when no progression is active
  progressionNumerals: number[] | null; // chord roots of the active progression
  inversion: Inversion;
  caged: CagedShape | null; // the CAGED position, or null for the whole neck
  currentStep: number | null;
  soundingMarker: Marker | null; // the place the arpeggio is playing now, which glows
  isLight: boolean;
  isLeftHanded: boolean; // mirrored, with the nut on the right
  isUpsideDown: boolean; // and the lowest string at the top: a right-handed guitar turned over
  fitToContainer?: boolean; // full-screen view: stretch to the container's height
  isReadingSize?: boolean; // upright phone: a fixed, readable size that scrolls sideways
};

// The board's own colors: near-black, or off-white in light mode. The notes keep theirs in both.
const DARK = { board: '#050505', ink: '255, 255, 255', inlay: '#b6bcc3', lift: 'rgba(0,0,0,0.55)' };
const LIGHT = { board: '#f7f5f0', ink: '20, 20, 20', inlay: '#9aa1a9', lift: 'rgba(0,0,0,0.25)' };

const BASE_STRING_GAP = 28;
// On an upright phone: strings a little further apart, and pixels per drawing unit
const PHONE_STRING_GAP = 35;
const PHONE_SCALE = 210 / 204;
// Larger screens stop looking like a neck past 48; a sideways phone needs more to fill its height
const MAX_STRING_GAP = 48;
const MAX_STRING_GAP_PHONE = 64;
const PHONE_MAX_WIDTH = 900;
// Notes grow with the string gap, up to 1.8x (1.5x on the narrower frets of the 24-fret neck)
const MAX_MARKER_SCALE = 1.8;
const MAX_MARKER_SCALE_FULL_NECK = 1.5;
const INLAY_GUTTER = 16; // space below the strings for the fret dots
// Full-screen view: a deeper gutter (the larger notes would crowd the dots) and the same again
// above the strings for a second row of dots, so the board is even top and bottom
const FULLSCREEN_INLAY_GUTTER = INLAY_GUTTER + 8;

export default function Fretboard({
  markers,
  openStrings,
  maxFrets,
  rootPc,
  intervals,
  scaleId,
  degreeNames,
  labelMode,
  colorMode,
  chordSize,
  chordRootDegree,
  progressionNumerals,
  inversion,
  caged,
  currentStep,
  soundingMarker,
  isLight,
  isLeftHanded,
  isUpsideDown,
  fitToContainer = false,
  isReadingSize = false,
}: Props) {
  const palette = isLight ? LIGHT : DARK;
  const ink = (opacity: number) => `rgba(${palette.ink}, ${opacity})`;
  const strings = openStrings.length;
  const isCompact = maxFrets <= 12;
  const fretWidth = isCompact ? 68 : 48;
  const padding = isCompact ? 24 : 24;
  const openSpacing = isCompact ? 60 : 48;
  const nutX = padding + openSpacing;
  const stringsEnd = nutX + maxFrets * fretWidth;
  const width = stringsEnd + padding;
  const bottomGutter = fitToContainer ? FULLSCREEN_INLAY_GUTTER : INLAY_GUTTER;
  const topGutter = fitToContainer ? FULLSCREEN_INLAY_GUTTER : 0;

  // In the full-screen view, spread the strings out to fill the container's height
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerBox, setContainerBox] = useState<{ width: number; aspect: number } | null>(null);
  useEffect(() => {
    const el = containerRef.current;
    if (!fitToContainer || !el) return;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth > 0) {
        setContainerBox({
          width: el.clientWidth,
          aspect: Math.round((el.clientHeight / el.clientWidth) * 100) / 100,
        });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fitToContainer]);
  const fittedGap =
    fitToContainer && containerBox
      ? (containerBox.aspect * width - padding * 2 - topGutter - bottomGutter) / (strings - 1)
      : isReadingSize
      ? PHONE_STRING_GAP
      : BASE_STRING_GAP;
  const maxGap = containerBox && containerBox.width < PHONE_MAX_WIDTH ? MAX_STRING_GAP_PHONE : MAX_STRING_GAP;
  const stringGap = Math.min(Math.max(fittedGap, BASE_STRING_GAP), maxGap);
  const markerScale = Math.min(stringGap / BASE_STRING_GAP, isCompact ? MAX_MARKER_SCALE : MAX_MARKER_SCALE_FULL_NECK);

  const stringAreaHeight = padding * 2 + (strings - 1) * stringGap;
  const boardHeight = topGutter + stringAreaHeight + bottomGutter;
  const totalHeight = boardHeight;

  const degreeColors = getScaleDegreeColors(scaleId);
  const scale = SCALES[scaleId];
  const markerFontSize = `calc(var(--marker-font-size, 10px) * ${markerScale})`;
  // Two-spelling labels such as '♯4/♭5' are wider than a marker at the normal size
  const longLabelFontSize = `calc(var(--marker-font-size, 10px) * ${markerScale * 0.78})`;
  const colorForDegree = (degree: number) =>
    degreeColors[Math.min(Math.max(degree, 1) - 1, degreeColors.length - 1)];

  const display = useMemo(
    () =>
      getFretboardDisplay({
        markers,
        openStrings,
        rootPc,
        scaleLength: intervals.length,
        maxFrets,
        chordSize,
        chordRootDegree,
        progressionNumerals,
        inversion,
        caged,
        currentStep,
      }),
    [markers, openStrings, rootPc, intervals.length, maxFrets, chordSize, chordRootDegree, progressionNumerals, inversion, caged, currentStep]
  );

  // Where things go across the board: mirrored for a left-handed player
  const across = (x: number) => (isLeftHanded ? width - x : x);
  const fretX = (fret: number) => across(nutX + fret * fretWidth);
  const noteX = (fret: number) => across(nutX + (fret - 0.5) * fretWidth);
  // The lowest string is at the bottom, nearest the player, except on a guitar turned over
  const stringY = (sIdx: number) =>
    topGutter + padding + (isLeftHanded && isUpsideDown ? sIdx : strings - 1 - sIdx) * stringGap;
  const stringStartX = across(padding);
  const stringEndX = across(stringsEnd);

  // Inlay dots centered between visual grid bottom (where fret lines end) and panel bottom
  const fretTop = topGutter + padding - 16; // fret lines extend 16 units past the outer strings
  const fretBottom = topGutter + stringAreaHeight - padding + 16;
  // Dots below the strings, and in the full-screen view above them too
  const inlayRows = topGutter > 0 ? [(fretBottom + boardHeight) / 2, fretTop / 2] : [(fretBottom + boardHeight) / 2];
  const inlayFrets = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];

  return (
    <div className="fretboard-container" ref={containerRef}>
      <svg
        width="100%"
        style={isReadingSize ? { width: width * PHONE_SCALE } : undefined}
        viewBox={`0 0 ${width} ${totalHeight}`} role="img"
        aria-label="Guitar fretboard"
      >
        {/* board background */}
        <rect x={0} y={0} width={width} height={boardHeight} fill={palette.board} rx={14} stroke={ink(0.2)} />

        {/* strings */}
        {openStrings.map((_, s) => (
          <line
            key={`str-${s}`}
            x1={stringStartX}
            y1={stringY(s)}
            x2={stringEndX}
            y2={stringY(s)}
            stroke={ink(0.5)}
            strokeWidth={1.4}
          />
        ))}

        {/* nut */}
        <rect
          x={Math.min(across(nutX - 7), across(nutX))}
          y={fretTop}
          width={7}
          height={stringAreaHeight - padding * 2 + 32}
          fill={ink(0.8)}
        />

        {/* frets - stay within string area, don't extend into marker lane */}
        {Array.from({ length: maxFrets + 1 }).map((_, f) => (
          <line
            key={`f-${f}`}
            x1={fretX(f)}
            y1={fretTop}
            x2={fretX(f)}
            y2={fretBottom}
            stroke={ink(f % 12 === 0 ? 0.5 : 0.2)}
            strokeWidth={f % 12 === 0 ? 1.8 : 1}
          />
        ))}

        {/* inlays */}
        {inlayFrets.map((fret) => {
          if (fret > maxFrets) return null;
          const centerX = noteX(fret);
          const isOctave = fret % 12 === 0;
          const dots = inlayRows.flatMap((y) =>
            isOctave
              ? [
                  { x: centerX - 7, y },
                  { x: centerX + 7, y },
                ]
              : [{ x: centerX, y }]
          );
          return dots.map(({ x, y }, idx) => (
            <circle key={`inlay-${fret}-${idx}`} cx={x} cy={y} r={4} fill={palette.inlay} />
          ));
        })}

        {/* markers */}
        {display.notes.map(({ marker, ring, faded }) => {
          const x = noteX(marker.fret);
          const y = stringY(marker.stringIndex);
          const isKeyRootAnchor = ring === 'anchor';
          const isAccent = ring === 'accent';

          // Shared tones belong to several chords; the first chord picks the color
          const chordIndices = display.chordsByDegree?.get(marker.degree) ?? null;

          // Mono: board color fill for an outline-only look that still masks the strings.
          // Multi-chord progressions: the color of the chord's root degree (same as the piano).
          let fill: string;
          if (colorMode === 'mono') {
            fill = palette.board;
          } else if (chordIndices && progressionNumerals && progressionNumerals.length > 1) {
            // While stepping, the current chord's tones all take its color, shared tones included
            const chordIndex = currentStep !== null && chordIndices.includes(currentStep) ? currentStep : chordIndices[0];
            fill = colorForDegree(progressionNumerals[chordIndex]);
          } else {
            fill = colorForDegree(marker.degree);
          }

          // Step mode: dim markers that don't belong to the current chord; and those outside the CAGED position
          const isActiveInStepMode = currentStep === null || !chordIndices || chordIndices.includes(currentStep);
          // The note the arpeggio is playing shows fully even if it is one faded out
          const isSounding =
            soundingMarker?.stringIndex === marker.stringIndex && soundingMarker.fret === marker.fret;
          const markerOpacity = isSounding || (isActiveInStepMode && !faded) ? 1 : 0.2;

          const label =
            labelMode === 'degree'
              ? formatDegreeLabel(scale.degreeLabels[marker.degree - 1] ?? String(marker.degree))
              : degreeNames[marker.degree - 1] ?? pcToName(marker.pc);

          // Compute text color based on fill luminance for contrast
          // Mono: softened text on the board's own color
          const monoInk = ink(0.88);
          const textFill = colorMode !== 'mono' ? pickTextColor(fill) : monoInk;
          // Subtle shadow for text readability (no stroke/outline)
          const textShadow = colorMode !== 'mono' ? 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.55))' : undefined;
          // Mono: subtle lift shadow for separation; Color: soft colored glow
          // The note sounding glows more strongly (in Mono, in the outline's color)
          const glow = colorMode === 'mono' ? ink(0.7) : fill;
          const dotFilter = isSounding
            ? `drop-shadow(0 0 7px ${glow}) drop-shadow(0 0 12px ${glow})`
            : colorMode === 'mono'
              ? `drop-shadow(0 1px 2px ${palette.lift})`
              : `drop-shadow(0 0 12px ${fill}44)`;

          // Thick stroke for the shape to play (or each chord's bass); medium stroke for degree 1 in scale mode
          const hasThickStroke = hasThickRing(ring);
          const useStandoutOutline = hasThickStroke || isAccent;

          let strokeColor: string;
          let strokeWidth: number;
          if (colorMode === 'mono') {
            // Mono: accented notes (same as Color mode) get brighter/thicker ring
            if (useStandoutOutline) {
              strokeColor = ink(0.98);
              strokeWidth = 2;
            } else {
              strokeColor = monoInk;
              strokeWidth = 1;
            }
          } else if (useStandoutOutline) {
            strokeColor = ink(1);
            strokeWidth = hasThickStroke ? 3 : (isAccent ? 2.2 : 1.4);
          } else {
            // Default: use string color for outline
            strokeColor = ink(0.5);
            strokeWidth = hasThickStroke ? 3 : (isAccent ? 2.2 : 1.4);
          }
          const radius = (hasThickStroke ? 12 : 11) * markerScale;

          return (
            <g
              key={`m-${marker.stringIndex}-${marker.fret}`}
              className="fret-marker"
              opacity={markerOpacity}
              onClick={() => playNote(marker.midi)}
            >
              {/* Halo on the shape's bass note (or the key root with no current chord) */}
              {isKeyRootAnchor && (
                <circle
                  cx={x}
                  cy={y}
                  r={20 * markerScale}
                  fill={ink(0.15)}
                />
              )}
              <circle
                cx={x}
                cy={y}
                r={radius}
                fill={fill}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                style={{ filter: dotFilter }}
              />
              <text
                x={x}
                y={y}
                fontSize={label.length > 3 ? longLabelFontSize : markerFontSize}
                dy="0.36em" // centers capitals and digits whatever the font
                textAnchor="middle"
                fill={textFill}
                style={{ filter: textShadow }}
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
