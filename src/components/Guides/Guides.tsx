import { useEffect, useRef, useState } from 'react';
import {
  AboutPage, CagedGuide, ChangesGuide, ChordsGuide, FeedbackPage, ScalesGuide, StartGuide,
} from './GuidePages';
import './Guides.css';

const GUIDES = [
  { title: 'Getting started', Page: StartGuide },
  { title: 'Scales', Page: ScalesGuide },
  { title: 'Chords', Page: ChordsGuide },
  { title: 'Chord changes', Page: ChangesGuide },
  { title: 'CAGED', Page: CagedGuide },
];
const OTHER_PAGES = [
  { title: 'Feedback', Page: FeedbackPage },
  { title: 'About', Page: AboutPage },
];

/** The ☰ button beside the title: a drop-down list of the guides, and the page of the chosen one. */
export default function Guides() {
  const [isOpen, setIsOpen] = useState(false);
  const [guide, setGuide] = useState<(typeof GUIDES)[number] | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // A click elsewhere or Esc closes the menu
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setIsOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!guide) return;
    dialogRef.current?.showModal();
    document.body.classList.add('no-scroll');
    return () => document.body.classList.remove('no-scroll');
  }, [guide]);

  const item = (choice: (typeof GUIDES)[number]) => (
    <button
      key={choice.title}
      onClick={() => {
        setIsOpen(false);
        buttonRef.current?.focus(); // where the focus returns when the page closes
        setGuide(choice);
      }}
    >
      {choice.title}
    </button>
  );

  return (
    <div className="guides" ref={menuRef}>
      <button
        className="guides__menu-button"
        ref={buttonRef}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Menu"
        aria-expanded={isOpen}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      {isOpen && (
        <div className="guides__list">
          <div className="guides__heading">Guides</div>
          {GUIDES.map(item)}
          <hr />
          {OTHER_PAGES.map(item)}
        </div>
      )}
      {guide && (
        <dialog
          className="guide"
          ref={dialogRef}
          aria-labelledby="guide-title"
          onClose={() => setGuide(null)}
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close(); // the backdrop
          }}
        >
          <div className="guide__page">
            <header>
              <h2 id="guide-title">{guide.title}</h2>
              <button className="guide__close" onClick={() => dialogRef.current?.close()} aria-label="Close guide">
                ✕
              </button>
            </header>
            <div className="guide__text">
              <guide.Page />
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
