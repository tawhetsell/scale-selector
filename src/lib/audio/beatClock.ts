import type { ArpeggioNote } from '../music/arpeggio';

const BEATS_PER_BAR = 4;

export type BeatEvent =
  | { type: 'click'; time: number }
  | { type: 'note'; time: number; note: ArpeggioNote; chord: number };

/**
 * One beat for the metronome and the arpeggiator, so that played together they stay together.
 * Whichever starts first starts it, on a beat straight away; the other joins on the next beat.
 * It makes no sound: advance() lists what is due, and the player schedules it. Times are in seconds.
 */
export class BeatClock {
  /** A new tempo takes effect from the next beat. */
  bpm = 120;
  /** Pick each note at random from the chord's (never the same one twice running). */
  isRandom = false;
  chords: ArpeggioNote[][] = [];

  private metronome = false;
  private arpeggio = false;
  private notesPerBeat = 2;
  private beatStart = 0;
  private beatLength = 0;
  /** Everything before this time has been handed out. */
  private position = 0;
  /** The arpeggio's next note within the beat. */
  private subdivision = 0;
  private waitsForBeat = false;
  private beatInBar = 0;
  private chord = 0;
  private step = 0;
  private lastRandom = -1;

  get isRunning() {
    return this.metronome || this.arpeggio;
  }

  private start(now: number) {
    this.beatStart = now;
    this.beatLength = 0; // so a beat starts right now
    this.position = now;
    this.subdivision = 0;
  }

  setMetronome(on: boolean, now: number) {
    if (on && !this.isRunning) this.start(now);
    this.metronome = on;
  }

  setArpeggio(on: boolean, now: number, chord = 0) {
    if (on && !this.arpeggio) {
      if (!this.isRunning) this.start(now);
      this.waitsForBeat = true;
      this.chord = chord;
      this.step = 0;
    }
    this.arpeggio = on;
  }

  /** A change partway through a beat carries on from the next note the new length puts in it. */
  setNotesPerBeat(count: number) {
    if (count === this.notesPerBeat) return;
    this.notesPerBeat = count;
    this.subdivision = 0;
    while (this.subdivision < count && this.noteTime(this.subdivision) < this.position) this.subdivision++;
  }

  /** Moves the arpeggio to a chord, which starts from its first note and gets a bar from this beat. */
  moveTo(chord: number) {
    this.chord = chord;
    this.step = 0;
    this.beatInBar = 0;
  }

  private noteTime(k: number) {
    return this.beatStart + (k * this.beatLength) / this.notesPerBeat;
  }

  /** The clicks and notes due before `until`. After a long gap (a sleeping page) the beat starts afresh. */
  advance(now: number, until: number): BeatEvent[] {
    const events: BeatEvent[] = [];
    if (!this.isRunning) return events;
    if (this.position < now - 0.25) this.start(now);
    for (;;) {
      const nextBeat = this.beatStart + this.beatLength;
      const playsNotes = this.arpeggio && !this.waitsForBeat && this.subdivision < this.notesPerBeat && this.beatLength > 0;
      const nextNote = playsNotes ? this.noteTime(this.subdivision) : Infinity;
      const time = Math.min(nextBeat, nextNote);
      if (time >= until) break;
      if (nextNote < nextBeat) {
        this.playNote(Math.max(nextNote, now), events);
        this.subdivision++;
      } else {
        this.startBeat(nextBeat, events);
      }
    }
    this.position = until;
    return events;
  }

  private startBeat(time: number, events: BeatEvent[]) {
    this.beatStart = time;
    this.beatLength = 60 / this.bpm;
    this.subdivision = 0;
    if (this.metronome) events.push({ type: 'click', time });
    if (!this.arpeggio) return;
    if (this.waitsForBeat) {
      this.waitsForBeat = false;
      this.beatInBar = 0;
      return;
    }
    this.beatInBar++;
    // In a progression each chord gets a bar, then the next starts from its first note
    if (this.beatInBar >= BEATS_PER_BAR) {
      this.beatInBar = 0;
      if (this.chords.length > 1) {
        this.chord = (this.chord + 1) % this.chords.length;
        this.step = 0;
      }
    }
  }

  private playNote(time: number, events: BeatEvent[]) {
    if (this.chord >= this.chords.length) {
      this.chord = 0;
      this.step = 0;
    }
    const notes = this.chords[this.chord] ?? [];
    if (notes.length === 0) return;
    let index = this.step % notes.length;
    if (this.isRandom && notes.length > 1) {
      do index = Math.floor(Math.random() * notes.length);
      while (index === this.lastRandom);
      this.lastRandom = index;
    }
    this.step = (this.step + 1) % notes.length;
    events.push({ type: 'note', time, note: notes[index], chord: this.chord });
  }
}
