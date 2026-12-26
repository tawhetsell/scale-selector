import { describe, expect, it } from 'vitest';
import { BeatClock, type BeatEvent } from './beatClock';

const chord = (...midis: number[]) => midis.map((midi) => ({ midi, marker: null }));
const clockWith = (...chords: number[][]) => {
  const clock = new BeatClock();
  clock.chords = chords.map((c) => chord(...c));
  return clock;
};
/** Runs from one time to another in the player's 25 ms steps. */
function run(clock: BeatClock, from: number, to: number): BeatEvent[] {
  const events: BeatEvent[] = [];
  for (let t = from; t < to - 1e-9; t += 0.025) events.push(...clock.advance(t, Math.min(t + 0.025, to)));
  return events;
}
const times = (events: BeatEvent[], type: string) => events.filter((e) => e.type === type).map((e) => Math.round(e.time * 1000));
const midis = (events: BeatEvent[]) => events.flatMap((e) => (e.type === 'note' ? [e.note.midi] : []));

describe('BeatClock', () => {
  it('plays eighths in turn', () => {
    const clock = clockWith([60, 64, 67]);
    clock.setArpeggio(true, 0);
    const events = run(clock, 0, 1.01);
    expect(times(events, 'note')).toEqual([0, 250, 500, 750, 1000]);
    expect(midis(events)).toEqual([60, 64, 67, 60, 64]);
  });

  it('gives each chord a bar and goes round', () => {
    const clock = clockWith([60, 64, 67], [62, 65, 69]);
    clock.setArpeggio(true, 0);
    expect(midis(run(clock, 0, 4.1))).toEqual([60, 64, 67, 60, 64, 67, 60, 64, 62, 65, 69, 62, 65, 69, 62, 65, 60]);
  });

  it('starts from the chosen chord and moves when told', () => {
    const clock = clockWith([60], [62], [64]);
    clock.setArpeggio(true, 0, 1);
    expect(midis(run(clock, 0, 0.6))).toEqual([62, 62, 62]);
    clock.moveTo(2);
    expect(midis(run(clock, 0.6, 1.1))).toEqual([64, 64]);
  });

  it('joins the arpeggio to a running metronome on its next beat, and the other way round', () => {
    const a = clockWith([60]);
    a.setMetronome(true, 0);
    const first = run(a, 0, 0.3);
    a.setArpeggio(true, 0.3);
    const both = [...first, ...run(a, 0.3, 1.1)];
    expect(times(both, 'click')).toEqual([0, 500, 1000]);
    expect(times(both, 'note')).toEqual([500, 750, 1000]);

    const b = clockWith([60]);
    b.setArpeggio(true, 0);
    const notes = run(b, 0, 0.3);
    b.setMetronome(true, 0.3);
    const all = [...notes, ...run(b, 0.3, 1.1)];
    expect(times(all, 'click')).toEqual([500, 1000]);
    expect(times(all, 'note')).toEqual([0, 250, 500, 750, 1000]);
  });

  it('keeps to the beat when the note length changes partway through one', () => {
    const clock = clockWith([60]);
    clock.setArpeggio(true, 0);
    const events = run(clock, 0, 0.3);
    clock.setNotesPerBeat(4);
    expect(times([...events, ...run(clock, 0.3, 0.7)], 'note')).toEqual([0, 250, 375, 500, 625]);
  });

  it('never repeats a random note', () => {
    const clock = clockWith([60, 64, 67, 72]);
    clock.isRandom = true;
    clock.setArpeggio(true, 0);
    const played = midis(run(clock, 0, 20));
    expect(new Set(played)).toEqual(new Set([60, 64, 67, 72]));
    expect(played.every((n, i) => i === 0 || n !== played[i - 1])).toBe(true);
  });

  it('starts afresh after a long gap instead of rushing to catch up', () => {
    const clock = clockWith([60]);
    clock.setMetronome(true, 0);
    run(clock, 0, 0.1);
    expect(times(run(clock, 60, 60.1), 'click')).toEqual([60000]);
  });
});
