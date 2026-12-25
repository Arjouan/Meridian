'use client';

import { useState } from 'react';

/** A password that can be shown, to check it on a small keyboard. */
export function PasswordField({
  id,
  name,
  value,
  onChange,
  isNew,
  hint,
}: {
  id: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  /** Lets the browser suggest and save a strong one. */
  isNew?: boolean;
  hint?: string;
}) {
  const [isShown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={id}>{name}</label>
      <div className="password">
        <input
          id={id}
          name={id}
          type={isShown ? 'text' : 'password'}
          value={value}
          required
          minLength={isNew ? 12 : undefined}
          maxLength={200}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={hint && `${id}-hint`}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" aria-pressed={isShown} onClick={() => setShown(!isShown)}>
          {isShown ? 'Hide' : 'Show'}
          <span className="visually-hidden"> {name.toLowerCase()}</span>
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
    </div>
  );
}
