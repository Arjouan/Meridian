'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { send } from '@/lib/api';
import { events, expected, type CallEvent } from '@/lib/events';
import { delay, fromField, moment, toField } from '@/lib/format';
import type { Voyage } from '@/lib/types';

const localClock = (field: string) =>
  new Date(fromField(field)).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

/** Records an actual arrival or departure, and corrects or removes one entered by mistake. */
export function RecordTime({ voyage }: { voyage: Voyage }) {
  const router = useRouter();
  const list = events(voyage);
  const [draft, setDraft] = useState<{ key: string; time: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const opener = useRef<HTMLButtonElement>(null);
  const eventField = useRef<HTMLSelectElement>(null);
  const timeField = useRef<HTMLInputElement>(null);
  const isOpen = draft !== null;
  const wasOpen = useRef(false);

  // Keyboard and screen reader users follow the form as it opens and closes.
  useEffect(() => {
    if (isOpen) eventField.current?.focus();
    else if (wasOpen.current) opener.current?.focus();
    wasOpen.current = isOpen;
  }, [isOpen]);
  useEffect(() => {
    if (error) timeField.current?.focus();
  }, [error]);

  const choose = (event: CallEvent) => {
    setError('');
    setDraft({ key: event.key, time: toField(event.actual ?? Date.now()) });
  };
  const open = () => {
    setSaved('');
    choose(expected(list, Date.now()));
  };
  const close = () => {
    setError('');
    setDraft(null);
  };

  const event = list.find(({ key }) => key === draft?.key);

  const save = async (time: string | null) => {
    if (!event || saving) return;
    setSaving(true);
    setError('');
    const result = await send('PATCH', `voyages/${voyage.id}/port-calls/${event.callId}`, {
      [event.field]: time,
    });
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSaved(time ? `Saved. ${event.name}: ${moment(time)} UTC.` : `Removed. ${event.name}.`);
    setDraft(null);
    router.refresh();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (draft) save(fromField(draft.time));
  };

  return (
    <div className="entry">
      {draft && event ? (
        <form onSubmit={submit} aria-label="Record arrival or departure">
          <div>
            <label htmlFor="record-event">Event</label>
            <select
              id="record-event"
              ref={eventField}
              value={draft.key}
              disabled={saving}
              onChange={(e) => choose(list.find(({ key }) => key === e.target.value) as CallEvent)}
            >
              {list.map(({ key, name, actual }) => (
                <option key={key} value={key}>
                  {name}
                  {actual && ' (recorded)'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="record-time">Actual time (UTC)</label>
            <input
              id="record-time"
              ref={timeField}
              type="datetime-local"
              max="9999-12-31T23:59"
              required
              value={draft.time}
              disabled={saving}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'record-error record-hint' : 'record-hint'}
              onChange={(e) => {
                setError('');
                setDraft({ ...draft, time: e.target.value });
              }}
            />
            <p id="record-hint" className="hint">
              {draft.time && <>On your clock: {localClock(draft.time)}. </>}
              {event.planned && <>Planned: {moment(event.planned)} UTC</>}
              {event.planned && draft.time && <> ({delay(event.planned, fromField(draft.time))})</>}
            </p>
          </div>
          <p id="record-error" className="missing" role="alert">
            {error}
          </p>
          <div className="buttons">
            <button type="submit" className="primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save time'}
            </button>
            {event.actual && (
              <button type="button" disabled={saving} onClick={() => save(null)}>
                Remove time
              </button>
            )}
            <button type="button" disabled={saving} onClick={close}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="primary" ref={opener} onClick={open}>
          Record arrival / departure
        </button>
      )}
      <p className="saved" role="status">
        {saved}
      </p>
    </div>
  );
}
