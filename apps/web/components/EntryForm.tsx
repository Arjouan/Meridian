'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';

/**
 * A form that opens on the page it changes. It moves focus to the first field, blocks double
 * sending, and keeps everything typed when saving fails.
 */
export function EntryForm({
  label,
  submit,
  danger,
  onSave,
  onCancel,
  children,
}: {
  label: string;
  submit: string;
  /** For actions that cannot be undone. Focus starts on Cancel. */
  danger?: boolean;
  /** Saves, and gives back what went wrong, if anything. */
  onSave: () => Promise<string | undefined>;
  /** Left out when there is no way around the form, such as signing in. */
  onCancel?: () => void;
  children: ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const errorLine = useRef<HTMLParagraphElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const first = danger ? '[data-cancel]' : 'input:checked, input:not([type=radio], [hidden]), select';
    form.current?.querySelector<HTMLElement>(first)?.focus();
  }, [danger]);
  useEffect(() => {
    if (error) errorLine.current?.focus();
  }, [error]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const problem = await onSave();
    setSaving(false);
    if (problem) setError(problem);
  };

  return (
    // POST, so that nothing typed ends up in the address if the page's script has not loaded yet.
    <form
      ref={form}
      method="post"
      aria-label={label}
      onSubmit={onSubmit}
      onChange={() => setError('')}
    >
      <fieldset disabled={saving} className="fields">
        {children}
      </fieldset>
      <p ref={errorLine} tabIndex={-1} className="missing" role="alert">
        {error}
      </p>
      <div className="buttons">
        <button type="submit" className={danger ? 'danger' : 'primary'} disabled={saving}>
          {saving ? 'Working…' : submit}
        </button>
        {onCancel && (
          <button type="button" data-cancel disabled={saving} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

/** Puts keyboard focus back on the button when its form closes. */
export function useFocusBack(isOpen: boolean, opener: RefObject<HTMLButtonElement>) {
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !isOpen) opener.current?.focus();
    wasOpen.current = isOpen;
  }, [isOpen, opener]);
}
