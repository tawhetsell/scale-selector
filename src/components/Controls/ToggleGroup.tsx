import type { ReactNode } from 'react';

type Option<T> = { value: T; content: ReactNode; label: string; disabled?: boolean };

/** A row of buttons of which one is selected. */
export default function ToggleGroup<T extends string | number | boolean>({
  label, value, options, onSelect,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onSelect: (value: T) => void;
}) {
  return (
    <div className="visual-toggle" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          className={`visual-toggle__btn ${option.value === value ? 'visual-toggle__btn--active' : ''}`}
          onClick={() => onSelect(option.value)}
          role="radio"
          aria-checked={option.value === value}
          aria-label={option.label}
          disabled={option.disabled}
        >
          {option.content}
        </button>
      ))}
    </div>
  );
}
