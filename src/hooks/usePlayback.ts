import { useCallback, useEffect, useRef, useState } from 'react';
import { BeatClock, type BeatEvent } from '../lib/audio/beatClock';
import { getAudioContext, playClick, playNote } from '../lib/audio/synth';
import type { ArpeggioNote } from '../lib/music/arpeggio';

type Options = {
  bpm: number;
  notesPerBeat: number;
  isRandom: boolean;
  chords: ArpeggioNote[][]; // the arpeggio's notes in playing order, one list per chord
  currentStep: number | null; // the legend's chord; the arpeggio moves there when it is changed
  onChord: (chord: number) => void; // the arpeggio has reached another chord
};

/** Plays the metronome and the arpeggiator, and says which note is sounding so it can light up. */
export function usePlayback({ bpm, notesPerBeat, isRandom, chords, currentStep, onChord }: Options) {
  const [isMetronomePlaying, setMetronomePlaying] = useState(false);
  const [isArpeggioPlaying, setArpeggioPlaying] = useState(false);
  const [soundingNote, setSoundingNote] = useState<ArpeggioNote | null>(null);
  const [clock] = useState(() => new BeatClock());
  // The chord the arpeggio was last seen (or told) to play
  const chordRef = useRef<number | null>(null);
  const onChordRef = useRef(onChord);

  useEffect(() => {
    onChordRef.current = onChord;
    clock.bpm = bpm;
    clock.isRandom = isRandom;
    clock.chords = chords;
    clock.setNotesPerBeat(notesPerBeat);
  }, [clock, bpm, isRandom, chords, notesPerBeat, onChord]);

  // A chord chosen in the legend while the arpeggio plays
  useEffect(() => {
    if (isArpeggioPlaying && currentStep !== null && currentStep !== chordRef.current) {
      chordRef.current = currentStep;
      clock.moveTo(currentStep);
    }
  }, [clock, currentStep, isArpeggioPlaying]);

  const isPlaying = isMetronomePlaying || isArpeggioPlaying;
  useEffect(() => {
    if (!isPlaying) return;
    const ctx = getAudioContext();
    let waiting: Extract<BeatEvent, { type: 'note' }>[] = []; // scheduled notes that haven't sounded yet
    let frame = 0;

    const schedule = () => {
      for (const event of clock.advance(ctx.currentTime, ctx.currentTime + 0.1)) {
        if (event.type === 'click') playClick(event.time);
        else {
          playNote(event.note.midi, event.time);
          waiting.push(event);
        }
      }
    };
    // Light each note up when it is heard, not when it is scheduled
    const show = () => {
      const heard = ctx.currentTime - (ctx.outputLatency || 0);
      const due = waiting.filter((event) => event.time <= heard);
      if (due.length > 0) {
        waiting = waiting.filter((event) => event.time > heard);
        const { note, chord } = due[due.length - 1];
        setSoundingNote(note);
        if (chord !== chordRef.current) {
          chordRef.current = chord;
          onChordRef.current(chord);
        }
      }
      frame = requestAnimationFrame(show);
    };
    // Browsers slow a hidden page's timers down too much to keep a beat, so stop
    const onVisibility = () => {
      if (document.hidden) stop();
    };
    const stop = () => {
      clock.setMetronome(false, 0);
      clock.setArpeggio(false, 0);
      setMetronomePlaying(false);
      setArpeggioPlaying(false);
      setSoundingNote(null);
    };

    schedule();
    show();
    const timer = window.setInterval(schedule, 25);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [clock, isPlaying]);

  // Both start the audio inside the click handler; some browsers only allow it there
  const toggleMetronome = useCallback(() => {
    clock.setMetronome(!isMetronomePlaying, getAudioContext().currentTime);
    setMetronomePlaying(!isMetronomePlaying);
  }, [clock, isMetronomePlaying]);

  const toggleArpeggio = useCallback(() => {
    chordRef.current = currentStep ?? 0;
    clock.setArpeggio(!isArpeggioPlaying, getAudioContext().currentTime, currentStep ?? 0);
    setArpeggioPlaying(!isArpeggioPlaying);
    setSoundingNote(null);
  }, [clock, isArpeggioPlaying, currentStep]);

  return {
    isMetronomePlaying,
    isArpeggioPlaying,
    soundingNote: isArpeggioPlaying ? soundingNote : null,
    toggleMetronome,
    toggleArpeggio,
  };
}
