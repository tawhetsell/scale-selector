import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { useAppearance } from './hooks/useAppearance';
import { useFullscreen } from './hooks/useFullscreen';
import { useMediaQuery } from './hooks/useMediaQuery';
import { usePlayback } from './hooks/usePlayback';
import { useSavedState } from './hooks/useSavedState';
import Fretboard from './components/Fretboard/Fretboard';
import PianoKeyboard from './components/PianoKeyboard/PianoKeyboard';
import ProgressionLegend, { type LegendChord } from './components/ProgressionLegend/ProgressionLegend';
import { resolveStep } from './components/ProgressionLegend/legendSteps';
import { KEY_NAMES, nameToPc, spellScaleDegrees } from './lib/music/notes';
import { SCALES, getGroupedScales } from './lib/music/scales';
import { describeChords, formatNumeral, getScaleTriads, type ChordSize, type Inversion } from './lib/music/chords';
import { getDegreeColor } from './lib/music/colors';
import { getTuningPreset } from './lib/music/tunings';
import { CAGED_SHAPES, cagedLabel, nextCaged, type CagedShape } from './lib/music/caged';
import { getScaleProgressions } from './lib/music/progressions';
import {
  ARPEGGIO_PATTERNS,
  ARPEGGIO_RATES,
  NOTES_PER_BEAT,
  arpeggioOrder,
  guitarArpeggio,
  pianoArpeggio,
  type ArpeggioPattern,
  type ArpeggioRate,
} from './lib/music/arpeggio';
import { computeFretMap } from './lib/music/theory';
import Metronome, { MAX_BPM, MIN_BPM } from './components/Metronome/Metronome';
import ArpeggioControl from './components/Controls/ArpeggioControl';
import MarginButtons, { type MarginButton } from './components/Controls/MarginButtons';
import ToggleGroup from './components/Controls/ToggleGroup';
import { EnterFullScreenIcon, GuitarIcon, MoonIcon, PianoIcon, SunIcon } from './components/Controls/icons';
import Guides from './components/Guides/Guides';

const SCALE_NAME_ABBREVIATIONS: Array<[RegExp, string]> = [
  [/Harmonic/gi, 'Harm.'],
  [/Melodic/gi, 'Mel.'],
  [/Dominant/gi, 'Dom.'],
  [/Diminished/gi, 'Dim.'],
  [/Augmented/gi, 'Aug.'],
  [/Pentatonic/gi, 'Pent.'],
  [/Japanese/gi, 'Jap.'],
  [/Natural/gi, 'Nat.'],
  [/Minor/gi, 'Min.'],
  [/Major/gi, 'Maj.'],
  [/Locrian/gi, 'Locr.'],
  [/Lydian/gi, 'Lyd.'],
  [/Mixolydian/gi, 'Mixolyd.'],
  [/Phrygian/gi, 'Phryg.'],
  [/Aeolian/gi, 'Aeol.'],
  [/Ionian/gi, 'Ion.'],
  [/Chromatic/gi, 'Chrom.'],
  [/Hungarian/gi, 'Hung.'],
  [/Spanish/gi, 'Span.'],
  [/Acoustic/gi, 'Acous.'],
  [/Altered/gi, 'Alt.'],
  [/Bebop/gi, 'Beb.'],
];

function shortenScaleName(name: string): string {
  if (name.length <= 16) return name;

  let label = name.replace(/\s*\([^)]*\)/g, '').trim();
  for (const [pattern, replacement] of SCALE_NAME_ABBREVIATIONS) {
    label = label.replace(pattern, replacement);
  }
  label = label.replace(/\s+/g, ' ').trim();

  if (label.length > 16) {
    label = `${label.slice(0, 15).trimEnd()}…`;
  }

  return label;
}

type ViewMode = 'scale' | 'triads' | 'tetrads';
type Voicing = 'root' | '1st' | '2nd' | '3rd';
type VisualMode = 'guitar' | 'piano';
// Right-handed, left-handed, or left-handed on a right-handed guitar turned over
type Hand = 'R' | 'L' | 'LU';
const NEXT_HAND: Record<Hand, Hand> = { R: 'L', L: 'LU', LU: 'R' };
const HAND_NAMES: Record<Hand, string> = { R: 'Right-handed', L: 'Left-handed', LU: 'Left-handed, upside down' };

/** For a saved setting: whether it is still one of the choices. */
const oneOf = (choices: readonly unknown[]) => (value: unknown) => choices.includes(value);
const isBoolean = (value: unknown) => typeof value === 'boolean';

const VOICING_INVERSIONS: Record<Voicing, Inversion> = { root: 0, '1st': 1, '2nd': 2, '3rd': 3 };

// Static scale groups - computed once at module load (hides Ionian since Major is equivalent)
const SCALE_GROUPS = getGroupedScales();

// 6-string guitar SVG dimensions: height=204, width=924 (12 frets compact)
const GUITAR_6_ASPECT = 204 / 924;

export default function App() {
  const [strings, setStrings] = useSavedState('strings', 6, oneOf([6, 7, 8]));
  const [scaleId, setScaleId] = useSavedState<keyof typeof SCALES>('scale', 'major', oneOf(Object.keys(SCALES)));
  const [rootName, setRootName] = useSavedState('key', 'E', oneOf(KEY_NAMES));
  const [maxFrets, setMaxFrets] = useSavedState('frets', 12, oneOf([12, 24]));
  const [labelMode, setLabelMode] = useSavedState<'degree' | 'letters'>('labels', 'letters', oneOf(['degree', 'letters']));
  const [colorMode, setColorMode] = useSavedState<'mono' | 'color'>('color', 'color', oneOf(['mono', 'color']));
  const [viewMode, setViewMode] = useSavedState<ViewMode>('chord', 'scale', oneOf(['scale', 'triads', 'tetrads']));
  const [chordRootDegree, setChordRootDegree] = useSavedState('degree', 1, oneOf([1, 2, 3, 4, 5, 6, 7]));
  // A progression the scale doesn't have is reset below
  const [selectedProgression, setSelectedProgression] = useSavedState('changes', 'scale', (v) => typeof v === 'string');
  const [caged, setCaged] = useSavedState<CagedShape | null>('caged', null, oneOf([null, ...CAGED_SHAPES]));
  const [savedVoicing, setVoicing] = useSavedState<Voicing>('voice', 'root', oneOf(Object.keys(VOICING_INVERSIONS)));
  const voicing = savedVoicing === '3rd' && viewMode !== 'tetrads' ? 'root' : savedVoicing; // triads have no 3rd inversion
  const [dropTuning, setDropTuning] = useSavedState('dropTuning', false, isBoolean);
  // The legend's chosen chord; currentStep below keeps it in range (null when there is no legend)
  const [step, setStep] = useState(0);
  const [visualMode, setVisualMode] = useSavedState<VisualMode>('instrument', 'guitar', oneOf(['guitar', 'piano']));
  const [fadeInactiveKeys, setFadeInactiveKeys] = useSavedState('focus', false, isBoolean);
  const [hand, setHand] = useSavedState<Hand>('hand', 'R', oneOf(['R', 'L', 'LU']));
  const [bpm, setBpm] = useSavedState('bpm', 120, (v) => Number.isInteger(v) && Number(v) >= MIN_BPM && Number(v) <= MAX_BPM);
  const [arpeggioPattern, setArpeggioPattern] = useSavedState<ArpeggioPattern>('arpPattern', 'up', oneOf(ARPEGGIO_PATTERNS));
  const [arpeggioRate, setArpeggioRate] = useSavedState<ArpeggioRate>('arpRate', 'eighth', oneOf(ARPEGGIO_RATES));
  const { isLight, toggle: toggleAppearance } = useAppearance();
  // A phone held upright (never a computer, however narrow its window): compact controls, and an instrument at a readable size that scrolls sideways
  const isPhone = useMediaQuery('(max-width: 720px) and (pointer: coarse)');

  // Ref for measuring instrument container width
  const stageRef = useRef<HTMLDivElement>(null);

  // Compute instrument height to match 6-string guitar proportions
  const updateInstrumentHeight = useCallback(() => {
    if (stageRef.current) {
      const width = stageRef.current.clientWidth;
      const targetHeight = Math.round(width * GUITAR_6_ASPECT);
      stageRef.current.style.setProperty('--instrument-height', `${targetHeight}px`);
    }
  }, []);

  // Update on mount and resize
  useEffect(() => {
    updateInstrumentHeight();
    window.addEventListener('resize', updateInstrumentHeight);
    return () => window.removeEventListener('resize', updateInstrumentHeight);
  }, [updateInstrumentHeight]);

  // Full-screen view of the instrument (and progression legend)
  const { isFullscreen, enter: enterFullscreen, exit: exitFullscreen } = useFullscreen(stageRef);

  // The stage changes width without a window resize when it covers the page on iPhone
  useLayoutEffect(() => {
    updateInstrumentHeight();
  }, [isFullscreen, updateInstrumentHeight]);

  // Keyboard focus moves to the exit button on entry (autoFocus) and back to the full-screen button on exit
  const fullscreenButtonRef = useRef<HTMLButtonElement>(null);
  const wasFullscreen = useRef(false);
  useEffect(() => {
    if (wasFullscreen.current && !isFullscreen) {
      fullscreenButtonRef.current?.focus({ preventScroll: true });
    }
    wasFullscreen.current = isFullscreen;
  }, [isFullscreen]);

  const openStrings = useMemo(() => getTuningPreset(strings, dropTuning), [strings, dropTuning]);
  const rootPc = useMemo(() => nameToPc(rootName), [rootName]);

  const scale = SCALES[scaleId];
  const markers = useMemo(
    () => computeFretMap(openStrings, maxFrets, rootPc, scale.intervals),
    [openStrings, maxFrets, rootPc, scale]
  );

  // Note names spelled for the key (F major gets Bb, not A#)
  const degreeNames = useMemo(
    () => spellScaleDegrees(rootName, scale.intervals, scale.degreeLabels),
    [rootName, scale]
  );

  const canShowTriads = scale.intervals.length === 7;

  const availableProgressions = useMemo(() => getScaleProgressions(scaleId), [scaleId]);
  const canShowProgressions = availableProgressions.length > 0;

  const activeProgression = useMemo(
    () => availableProgressions.find((p) => p.name === selectedProgression) ?? null,
    [availableProgressions, selectedProgression]
  );

  const isProgressionActive = activeProgression !== null;

  const chordSize: ChordSize | null = !canShowTriads
    ? null
    : viewMode === 'triads'
    ? 3
    : viewMode === 'tetrads'
    ? 4
    : null;
  const inversion = VOICING_INVERSIONS[voicing];
  const progressionNumerals = chordSize !== null && activeProgression ? activeProgression.numerals : null;

  const triads = useMemo(
    () => (canShowTriads ? getScaleTriads(scale) : []),
    [canShowTriads, scale]
  );

  const legendChords = useMemo((): LegendChord[] | null => {
    if (chordSize === null || !progressionNumerals || progressionNumerals.length < 2) return null;
    return describeChords(scale, progressionNumerals, chordSize, degreeNames).map((chord) => ({
      numeral: chord.numeral,
      name: chord.name,
      color: getDegreeColor(scaleId, chord.rootDegree - 1) ?? '#ffffff',
    }));
  }, [chordSize, progressionNumerals, scale, degreeNames, scaleId]);

  // A legend always has a current chord
  const currentStep = resolveStep(step, legendChords?.length ?? 0);

  // CHORD keeps its setting while a scale without chords is selected; it shows Off meanwhile
  const shownViewMode: ViewMode = canShowTriads ? viewMode : 'scale';
  // Progressions are always drawn in color; Mono comes back when the progression is cleared
  const shownColorMode = isProgressionActive ? 'color' : colorMode;

  useEffect(() => {
    if (chordRootDegree > scale.intervals.length) {
      setChordRootDegree(1);
    }
  }, [scale.intervals.length, chordRootDegree, setChordRootDegree]);

  // Reset the progression when the new scale doesn't have it
  useEffect(() => {
    if (selectedProgression !== 'scale' && !activeProgression) {
      setSelectedProgression('scale');
    }
  }, [selectedProgression, activeProgression, setSelectedProgression]);

  // When a progression is selected, default to triads view
  useEffect(() => {
    if (isProgressionActive) {
      if (viewMode === 'scale') {
        setViewMode('triads');
      }
    }
  }, [isProgressionActive, viewMode, setViewMode]);

  // What the arpeggiator plays: the progression's chords in turn, the chosen chord, or the scale
  const arpeggio = useMemo(() => {
    const options = {
      markers, openStrings, rootPc, intervals: scale.intervals, maxFrets,
      chordSize, chordRootDegree, progressionNumerals, inversion, caged,
    };
    const chords = visualMode === 'guitar' ? guitarArpeggio(options) : pianoArpeggio(options);
    return chords.map((notes) => arpeggioOrder(notes, arpeggioPattern));
  }, [
    markers, openStrings, rootPc, scale, maxFrets, chordSize, chordRootDegree, progressionNumerals, inversion, caged,
    visualMode, arpeggioPattern,
  ]);
  const { isMetronomePlaying, isArpeggioPlaying, soundingNote, toggleMetronome, toggleArpeggio } = usePlayback({
    bpm,
    notesPerBeat: NOTES_PER_BEAT[arpeggioRate],
    isRandom: arpeggioPattern === 'random',
    chords: arpeggio,
    currentStep,
    onChord: setStep, // the legend and the instrument follow the chord being played
  });

  // The scrolling instrument opens at the nut, which is on the right for a left-handed player
  const isReadingSize = isPhone && !isFullscreen;
  const scrollRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = isReadingSize && visualMode === 'guitar' && hand !== 'R' ? el.scrollWidth : 0;
  }, [isReadingSize, visualMode, hand]);

  const marginButtons: MarginButton[] = [
    {
      label: 'Note labels', value: labelMode === 'letters' ? 'Letters' : 'Numbers',
      content: labelMode === 'letters' ? 'ABC' : '123',
      onClick: () => setLabelMode(labelMode === 'letters' ? 'degree' : 'letters'),
    },
    {
      label: 'Color mode', value: shownColorMode === 'color' ? 'Color' : 'Monochrome',
      content: shownColorMode === 'color' ? 'Color' : 'Mono',
      onClick: () => setColorMode(shownColorMode === 'color' ? 'mono' : 'color'),
      disabled: isProgressionActive,
    },
  ];
  if (visualMode === 'guitar') {
    marginButtons.push(
      { label: 'String count', value: String(strings), caption: 'Strings', content: strings, onClick: () => setStrings(strings === 8 ? 6 : strings + 1) },
      { label: 'Frets', value: String(maxFrets), caption: 'Frets', content: maxFrets, onClick: () => setMaxFrets(maxFrets === 12 ? 24 : 12) },
      { label: 'CAGED shape', value: caged ? cagedLabel(caged) : 'Off', caption: 'CAGED', content: caged ?? 'Off', onClick: () => setCaged(nextCaged(caged)) }
    );
  } else {
    marginButtons.push({
      label: 'Keys', value: fadeInactiveKeys ? 'Focus' : 'All', caption: 'Keys',
      content: fadeInactiveKeys ? 'Focus' : 'All', onClick: () => setFadeInactiveKeys(!fadeInactiveKeys),
    });
  }

  const degreeDisabled = !canShowTriads || viewMode === 'scale' || isProgressionActive;

  return (
    <div className="app">
      <header className="app__header" inert={isFullscreen}>
        <Guides />
        <h1>Scale Selector</h1>
      </header>

      <section className="panel" inert={isFullscreen}>
        {/* Scale, Key, CAGED and Chord */}
        <div className="panel__row">
        <label className="control control--wide">
          <span className="control__label">Scale</span>
          <select
            value={scaleId}
            onChange={(e) => setScaleId(e.target.value as keyof typeof SCALES)}
          >
            {SCALE_GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.scales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {shortenScaleName(s.name)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <label className="control">
          <span className="control__label">Key</span>
          <select value={rootName} onChange={(e) => setRootName(e.target.value)}>
            {KEY_NAMES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <label className="control">
          <span className="control__label">CAGED</span>
          <select
            aria-label="CAGED shape"
            value={caged ?? 'none'}
            onChange={(e) => setCaged(e.target.value === 'none' ? null : (e.target.value as CagedShape))}
            disabled={visualMode === 'piano'}
          >
            <option value="none">Off</option>
            {CAGED_SHAPES.map((shape) => (
              <option key={shape} value={shape}>
                {isPhone ? shape : cagedLabel(shape)}
              </option>
            ))}
          </select>
        </label>

        <label className="control control--chord">
          <span className="control__label">Chord</span>
          <select
            value={shownViewMode}
            onChange={(e) => {
              const next = e.target.value as ViewMode;
              setViewMode(next);
              if (next === 'scale') {
                setSelectedProgression('scale');
                setStep(0);
              }
            }}
            disabled={!canShowTriads}
          >
            <option value="scale">Off</option>
            <option value="triads">Triads</option>
            <option value="tetrads">Tetrads</option>
          </select>
        </label>

        </div>

        {/* With chords: Degree, Voice and Changes */}
        {shownViewMode !== 'scale' && (
          <div className="panel__row">
            <label className="control">
              <span className="control__label">Degree</span>
              <select
                value={chordRootDegree}
                onChange={(e) => setChordRootDegree(Number(e.target.value))}
                disabled={degreeDisabled}
              >
                {triads.map((triad) => (
                  <option key={triad.rootDegree} value={triad.rootDegree}>
                    {triad.rootDegree}
                  </option>
                ))}
              </select>
            </label>

            <label className="control control--wide">
              <span className="control__label">Voice</span>
              <select
                value={voicing}
                onChange={(e) => setVoicing(e.target.value as Voicing)}
              >
                <option value="root">Root</option>
                <option value="1st">1st Inv</option>
                <option value="2nd">2nd Inv</option>
                {viewMode === 'tetrads' && <option value="3rd">3rd Inv</option>}
              </select>
            </label>

            <label className="control control--wide">
              <span className="control__label">Changes</span>
              <select
                aria-label="Chord changes"
                value={selectedProgression}
                onChange={(e) => {
                  setSelectedProgression(e.target.value);
                  setStep(0); // a new progression starts on its first chord
                }}
                disabled={!canShowProgressions}
              >
                <option value="scale">Off</option>
                {availableProgressions.map((p) => (
                  <option key={p.name} value={p.name}>
                    {formatNumeral(p.name)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </section>

      <section className="stage">
        <div className="stage__frame">
          <div
            className={`stage__visualization ${isFullscreen ? 'stage__visualization--fullscreen' : ''}`}
            ref={stageRef}
          >
            <div className={`stage__scroll ${isReadingSize ? 'stage__scroll--reading' : ''}`} ref={scrollRef}>
            {visualMode === 'guitar' ? (
              <Fretboard
                markers={markers}
                openStrings={openStrings}
                maxFrets={maxFrets}
                rootPc={rootPc}
                intervals={scale.intervals}
                scaleId={scaleId}
                degreeNames={degreeNames}
                labelMode={labelMode}
                colorMode={shownColorMode}
                chordSize={chordSize}
                chordRootDegree={chordRootDegree}
                progressionNumerals={progressionNumerals}
                inversion={inversion}
                caged={caged}
                currentStep={currentStep}
                soundingMarker={soundingNote?.marker ?? null}
                isLight={isLight}
                isLeftHanded={hand !== 'R'}
                isUpsideDown={hand === 'LU'}
                fitToContainer={isFullscreen}
                isReadingSize={isReadingSize}
              />
            ) : (
              <PianoKeyboard
                rootPc={rootPc}
                intervals={scale.intervals}
                scaleId={scaleId}
                degreeNames={degreeNames}
                labelMode={labelMode}
                colorMode={shownColorMode}
                chordSize={chordSize}
                chordRootDegree={chordRootDegree}
                progressionNumerals={progressionNumerals}
                inversion={inversion}
                currentStep={currentStep}
                fadeInactiveKeys={fadeInactiveKeys}
                soundingMidi={soundingNote?.midi ?? null}
              />
            )}
            </div>
            {legendChords && currentStep !== null && (
              <ProgressionLegend
                chords={legendChords}
                currentStep={currentStep}
                onStepChange={setStep}
              />
            )}
            {isFullscreen && (
              <MarginButtons
                onExit={exitFullscreen}
                isMetronomePlaying={isMetronomePlaying}
                toggleMetronome={toggleMetronome}
                isArpeggioPlaying={isArpeggioPlaying}
                toggleArpeggio={toggleArpeggio}
                buttons={marginButtons}
              />
            )}
          </div>
        </div>
      </section>

      <section className="panel panel--footer" inert={isFullscreen}>
        <ToggleGroup
          label="Visualization mode"
          value={visualMode}
          onSelect={setVisualMode}
          options={[
            { value: 'guitar', content: <GuitarIcon />, label: 'Guitar fretboard view' },
            { value: 'piano', content: <PianoIcon />, label: 'Piano keyboard view' },
          ]}
        />
        {visualMode === 'guitar' && (
          <ToggleGroup
            label="String count"
            value={strings}
            onSelect={setStrings}
            options={[6, 7, 8].map((n) => ({ value: n, content: n, label: `${n} strings` }))}
          />
        )}
        <ToggleGroup
          label="Color mode"
          value={shownColorMode}
          onSelect={setColorMode}
          options={[
            { value: 'color', content: 'Color', label: 'Color' },
            { value: 'mono', content: 'Mono', label: 'Monochrome', disabled: isProgressionActive },
          ]}
        />
        {visualMode === 'piano' && (
          <ToggleGroup
            label="Fade inactive keys"
            value={fadeInactiveKeys}
            onSelect={setFadeInactiveKeys}
            options={[
              { value: false, content: 'All', label: 'Show all keys' },
              { value: true, content: 'Focus', label: 'Fade non-scale keys' },
            ]}
          />
        )}
        <ToggleGroup
          label="Label mode"
          value={labelMode}
          onSelect={setLabelMode}
          options={[
            { value: 'letters', content: 'ABC', label: 'Label as letters' },
            { value: 'degree', content: '123', label: 'Label as numbers' },
          ]}
        />
        {visualMode === 'guitar' && (
          <>
            <ToggleGroup
              label="Fretboard size"
              value={maxFrets}
              onSelect={setMaxFrets}
              options={[
                { value: 12, content: 'Half', label: 'Half size (12 frets)' },
                { value: 24, content: 'Full', label: 'Full size (24 frets)' },
              ]}
            />
            <ToggleGroup
              label="Tuning"
              value={dropTuning}
              onSelect={setDropTuning}
              options={[
                { value: false, content: 'Tune', label: 'Standard tuning' },
                { value: true, content: 'Drop', label: 'Drop tuning (drop lowest string)' },
              ]}
            />
          </>
        )}

        <Metronome playing={isMetronomePlaying} onToggle={toggleMetronome} bpm={bpm} onBpm={setBpm} />
        <ArpeggioControl
          playing={isArpeggioPlaying}
          onToggle={toggleArpeggio}
          pattern={arpeggioPattern}
          onPattern={setArpeggioPattern}
          rate={arpeggioRate}
          onRate={setArpeggioRate}
        />

        <div className="footer-buttons">
          <button
            className="footer-button"
            onClick={toggleAppearance}
            aria-label={`Appearance: ${isLight ? 'Light' : 'Dark'}`}
            title={isLight ? 'Light' : 'Dark'}
          >
            {isLight ? <SunIcon /> : <MoonIcon />}
          </button>
          {visualMode === 'guitar' && (
            <button
              className="footer-button"
              onClick={() => setHand(NEXT_HAND[hand])}
              aria-label={`Hand: ${HAND_NAMES[hand]}`}
              title={HAND_NAMES[hand]}
            >
              {hand}
            </button>
          )}
          <button
            className="footer-button"
            ref={fullscreenButtonRef}
            onClick={enterFullscreen}
            aria-label="Full screen"
            title="Full screen"
          >
            <EnterFullScreenIcon />
          </button>
        </div>
      </section>
    </div>
  );
}
