import { useState } from 'react';

// The pages of the guides in the ☰ menu, the same as the iOS app's (GuidePages.swift there).
// The examples are all in E, the key the app starts in.

/** Terms, each with an explanation beside it. */
function List({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="guide-list">
      {rows.map(([term, text]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Short facts in two columns, in a box. */
function Table({ rows }: { rows: [string, string][] }) {
  return (
    <table className="guide-box guide-table">
      <tbody>
        {rows.map(([name, value]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            <td>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A chord written as one fret per string, lowest string first. */
function ChordFrets({ frets, name }: { frets: string; name: string }) {
  return (
    <div className="guide-box guide-chord">
      <div className="guide-chord__frets">
        {frets.split(' ').map((fret, i) => (
          <span key={i}>{fret}</span>
        ))}
      </div>
      <div className="guide-chord__name">{name}</div>
    </div>
  );
}

function WebLink({ address }: { address: string }) {
  return (
    <p>
      <a href={`https://${address}`} target="_blank" rel="noreferrer">
        {address}
      </a>
    </p>
  );
}

export function StartGuide() {
  return (
    <>
      <p>Pick a scale and a key, and the app shows you where its notes are on a guitar or a piano. Tap any note to hear it.</p>
      <h3>At the top</h3>
      <List
        rows={[
          ['Scale', 'Which scale to show.'],
          ['Key', 'The note the scale starts from.'],
          ['CAGED', 'Guitar only. Picks out one area of the neck.'],
          ['Chord', 'Shows chords from the scale. Triads have three notes, tetrads have four.'],
        ]}
      />
      <p>Turning Chord on adds three more menus:</p>
      <List
        rows={[
          ['Degree', 'Which chord of the scale to show.'],
          ['Voice', 'Which note of the chord is lowest.'],
          ['Changes', 'A chord progression to step through.'],
        ]}
      />
      <h3>At the bottom</h3>
      <List
        rows={[
          ['6  7  8', 'How many strings your guitar has.'],
          ['Color, Mono', 'Notes in color, or plain.'],
          ['ABC, 123', 'Note names, or each note’s number in the scale.'],
          ['Half, Full', '12 frets or 24.'],
          ['Tune, Drop', 'Standard tuning, or the lowest string tuned down a whole step.'],
          ['All, Focus', 'Piano only. Focus fades the keys you don’t need.'],
        ]}
      />
      <h3>Playing along</h3>
      <p>The control with a number like 120 is the metronome. The number is its speed in beats per minute.</p>
      <p>The one beside it plays the notes for you, one at a time: the scale, or the chord if one is showing. The arrow changes the order, and 1/8 changes how fast the notes go. Both controls keep the same beat.</p>
      <h3>The last row</h3>
      <List
        rows={[
          ['Sun, moon', 'Light or dark.'],
          ['R, L, LU', 'Right-handed, left-handed, or left-handed on a right-handed guitar turned upside down.'],
          ['Arrows', 'Full screen. On a phone, turning it sideways does the same.'],
        ]}
      />
    </>
  );
}

export function ScalesGuide() {
  return (
    <>
      <p>A scale is a set of notes that sound good together. One of them, the root, feels like home. The key names the root.</p>
      <h3>Colors</h3>
      <p>Each note of the scale has its own color, and the root is always pink. Find the pink notes first, then learn what is around them.</p>
      <h3>Numbers</h3>
      <p>Switch ABC to 123 to number the notes from the root. Major is the measuring stick: 1 2 3 4 5 6 7. A ♭ means one fret lower than in major, and a ♯ means one fret higher.</p>
      <Table
        rows={[
          ['Major', '1  2  3  4  5  6  7'],
          ['Aeolian (Nat)', '1  2  ♭3  4  5  ♭6  ♭7'],
          ['Pentatonic Min', '1  ♭3  4  5  ♭7'],
        ]}
      />
      <p>The numbers stay the same in every key, so a pattern you learn in E works everywhere.</p>
      <h3>Where to start</h3>
      <List
        rows={[
          ['Pentatonic Min', 'Five notes, and hard to sound wrong. Rock and blues solos.'],
          ['Major', 'Bright and settled. Most other scales are described by comparing them to it.'],
          ['Aeolian (Nat)', 'The natural minor scale. Darker and sadder.'],
          ['Mixolydian', 'Major with a lower 7th. Blues and classic rock.'],
          ['Dorian', 'Minor with a brighter 6th. Funk and jazz.'],
          ['Harmonic Minor', 'Minor with a raised 7th. Tense and dramatic.'],
        ]}
      />
      <h3>About modes</h3>
      <p>The Diatonic Modes all come from the major scale. E Dorian has the same notes as D major, but home is E instead of D, and that changes the mood.</p>
      <h3>Practicing</h3>
      <p>Press play on the control next to the metronome to hear the scale, and watch the notes light up. Then play it yourself, slowly, starting and ending on a root.</p>
    </>
  );
}

export function ChordsGuide() {
  return (
    <>
      <p>Chords are built from the scale. Start on any note, skip one, take the next, skip one, take the next. That is a triad.</p>
      <h3>Seven notes, seven chords</h3>
      <p>Each note of the scale has its own chord. Degree picks which one. In E major:</p>
      <Table
        rows={[
          ['1   I', 'E'],
          ['2   ii', 'F#m'],
          ['3   iii', 'G#m'],
          ['4   IV', 'A'],
          ['5   V', 'B'],
          ['6   vi', 'C#m'],
          ['7   vii°', 'D#°'],
        ]}
      />
      <p>Capital numerals are major chords and small ones are minor. The ° means diminished, a tense chord that wants to move on.</p>
      <h3>Triads and tetrads</h3>
      <p>A tetrad adds one more note, the 7th, for a richer sound. They are also called seventh chords.</p>
      <Table
        rows={[
          ['E', 'E  G#  B'],
          ['Emaj7', 'E  G#  B  D#'],
        ]}
      />
      <h3>Voice</h3>
      <p>Voice chooses which note of the chord is lowest. When it isn’t the root, the chord is called an inversion. The notes are the same, but the sound shifts a little.</p>
      <Table
        rows={[
          ['Root', 'E  G#  B'],
          ['1st Inv', 'G#  B  E'],
          ['2nd Inv', 'B  E  G#'],
        ]}
      />
      <p>Tetrads have a 3rd Inv too, with the 7th lowest.</p>
      <h3>On the guitar</h3>
      <p>You see every place the chord’s notes appear. The thick rings mark one shape you can play, and the ring with a halo is its lowest note.</p>
      <p>Choose a CAGED shape to see the chord somewhere else on the neck.</p>
      <h3>When Chord is dimmed</h3>
      <p>Chord only works with seven-note scales. It stays on Off for others, such as the pentatonics.</p>
    </>
  );
}

export function ChangesGuide() {
  return (
    <>
      <p>Chord changes, or a progression, are chords played in an order that goes somewhere. Most leave home, build some tension and come back.</p>
      <h3>Reading the names</h3>
      <p>The numerals say which note of the scale each chord starts on, so one name works in every key. In E major, ii-V-I is:</p>
      <Table
        rows={[
          ['ii', 'F#m'],
          ['V', 'B'],
          ['I', 'E'],
        ]}
      />
      <h3>Home, away, tension</h3>
      <List
        rows={[
          ['I', 'Home. It sounds finished.'],
          ['IV and ii', 'Away from home, but relaxed. They share two of their three notes.'],
          ['V', 'Tension. It wants to go back to I.'],
          ['vi', 'A sadder stand-in for I. They also share two notes.'],
        ]}
      />
      <h3>Why V pulls home</h3>
      <p>In E, the V chord is B, and it contains D#. That is one fret below E, so your ear expects it to rise. When it does, you feel the chord land.</p>
      <p>Set Chord to Tetrads and the pull gets stronger. B7 adds an A, which wants to fall one fret to the G# in the E chord.</p>
      <h3>Ones to try in Major</h3>
      <List
        rows={[
          ['I-IV-V', 'Blues, folk and rock and roll.'],
          ['I-V-vi-IV', 'Countless pop songs.'],
          ['ii-V-I', 'The backbone of jazz.'],
          ['I-vi-IV-V', 'The 1950s doo-wop sound.'],
        ]}
      />
      <h3>Other scales</h3>
      <p>Each seven-note scale has its own list, chosen to bring out what is different about it. In Mixolydian, for example, I-♭VII-IV uses the lower 7th.</p>
      <p>In natural minor the v chord is minor, so its pull is weak. Harmonic minor raises the 7th to make it major, and the pull comes back.</p>
      <h3>Stepping through</h3>
      <p>The chords appear under the fretboard. Tap one, or use the arrows. The current chord stays bright and the others fade.</p>
      <p>Press play on the control next to the metronome to hear them in turn, four beats each.</p>
      <p>Look for notes two chords share. Moving as few fingers as you can makes the change sound smooth.</p>
    </>
  );
}

export function CagedGuide() {
  return (
    <>
      <p>CAGED splits the neck into five areas, each built around a chord shape you may already know: open C, A, G, E and D.</p>
      <h3>A shape, not a key</h3>
      <p>This is an open C chord, from the low E string to the high E. An x is a string you don’t play.</p>
      <ChordFrets frets="x 3 2 0 1 0" name="C major" />
      <p>Move every note up four frets and it becomes an E chord. Your first finger does the job the nut did.</p>
      <ChordFrets frets="x 7 6 4 5 4" name="E major, C shape" />
      <p>So with Key on E and CAGED on C, you still see E major. The C only names the shape.</p>
      <h3>What you see</h3>
      <p>Bright notes are the ones in that area. The rest of the scale is faded.</p>
      <p>Ringed notes are the chord shape, and the one with the halo is its lowest root. The menu lists the string that root is on, such as C (5th).</p>
      <h3>Five shapes, one neck</h3>
      <p>The areas overlap, so each one leads into the next. For E major, going up the neck:</p>
      <Table
        rows={[
          ['E shape', 'frets 0–4'],
          ['D shape', 'frets 1–5'],
          ['C shape', 'frets 4–8'],
          ['A shape', 'frets 6–10'],
          ['G shape', 'frets 8–12'],
        ]}
      />
      <p>After G comes E again, 12 frets higher. Other keys use the same order but start on a different shape.</p>
      <h3>Using it</h3>
      <p>Pick one area and find the ringed chord. Then play the scale notes around it, and come back to a ringed note when you want to sound settled.</p>
      <p>Once that feels easy, move to the next shape up and do the same.</p>
      <p>If you can’t see the bright notes, slide the fretboard sideways.</p>
      <h3>With chords</h3>
      <p>Turn on Chord to see any chord of the key in the shape you picked. With Changes on, the chords stay in one area, so each one may use a different shape.</p>
    </>
  );
}

const ADDRESS = 'scale-selector@protonmail.com';

export function FeedbackPage() {
  const [isCopied, setIsCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(ADDRESS).then(() => setIsCopied(true), () => {});
  };
  return (
    <>
      <p>Found a mistake, or have an idea? I’d like to hear it.</p>
      <a className="guide-button" href={`mailto:${ADDRESS}?subject=${encodeURIComponent('Scale Selector feedback (web)')}`}>
        Report a problem or suggest an idea
      </a>
      <p>Or write to this address from any email app. Click to copy it.</p>
      <button className="guide-button" onClick={copy} aria-label={`Copy ${ADDRESS}`}>
        {ADDRESS}
      </button>
      <p role="status">{isCopied ? 'Address copied.' : ''}</p>
      <h3>What helps</h3>
      <p>
        For a problem, tell me the scale, key and chord you had chosen, and what looked or sounded wrong. A screenshot is
        great, and so is the name of your browser.
      </p>
    </>
  );
}

export function AboutPage() {
  return (
    <>
      <p>Scale Selector is made by Travis A. Whetsell.</p>
      <p>
        I’m an independent developer. My main job is as a professor of public policy, but I’m also a longtime guitarist and
        musician. I run a music project called Entropic Structure.
      </p>
      <h3>No ads, public code</h3>
      <p>
        Scale Selector has no ads and no subscription, and it collects nothing about you. The code for this web version is
        public on GitHub, where anyone can read it.
      </p>
      <h3>Links</h3>
      <WebLink address="github.com/tawhetsell/scale-selector" />
      <WebLink address="soundcloud.com/entropic_structure" />
      <h3>Credits</h3>
      <p>Developed with the help of Claude Code, by Anthropic.</p>
    </>
  );
}
