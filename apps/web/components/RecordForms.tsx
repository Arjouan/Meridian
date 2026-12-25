'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';
import { send, type Resource } from '@/lib/api';
import { changed } from '@/lib/container-rules';
import { EntryForm, useFocusBack } from './EntryForm';

type Shared<Draft> = {
  resource: Resource;
  /** What the form holds, which is not always what the API wants. */
  body: (draft: Draft) => object;
  fields: (draft: Draft, onChange: (draft: Draft) => void) => ReactNode;
};

/** On a list page: adds a record, then opens it. */
export function AddRecord<Draft>({
  resource,
  noun,
  empty,
  body,
  fields,
}: Shared<Draft> & { noun: string; empty: Draft }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  useFocusBack(draft !== null, opener);

  const save = async () => {
    if (!draft) return;
    const { item, error } = await send<{ id: string }>('POST', resource, body(draft));
    if (error || !item) return error;
    router.push(`/${resource}/${item.id}`);
    router.refresh();
  };

  return (
    <div className="entry">
      {draft ? (
        <EntryForm
          label={`Add a ${noun}`}
          submit={`Add ${noun}`}
          onSave={save}
          onCancel={() => setDraft(null)}
        >
          {fields(draft, setDraft)}
        </EntryForm>
      ) : (
        <button type="button" className="primary" ref={opener} onClick={() => setDraft(empty)}>
          Add {noun}
        </button>
      )}
    </div>
  );
}

/** On a record's page: edits it, or deletes it when nothing uses it any more. */
export function RecordActions<Draft>({
  resource,
  id,
  name,
  noun,
  current,
  usedBy,
  canDelete,
  insteadOfDeleting,
  body,
  fields,
}: Shared<Draft> & {
  id: string;
  name: string;
  noun: string;
  current: Draft;
  /** "2 voyages and 1 container": the API refuses to delete the record while it is used. */
  usedBy: string | null;
  canDelete: boolean;
  insteadOfDeleting: string;
}) {
  const router = useRouter();
  // The record as it was when the form opened: only the difference with it is sent.
  const [edit, setEdit] = useState<{ from: Draft; draft: Draft } | null>(null);
  const [isDeleting, setDeleting] = useState(false);
  const [saved, setSaved] = useState('');
  const opener = useRef<HTMLButtonElement>(null);
  useFocusBack(edit !== null || isDeleting, opener);

  const save = async () => {
    if (!edit) return;
    const changes = changed(body(edit.from), body(edit.draft));
    const isChanged = Object.keys(changes).length > 0;
    if (isChanged) {
      const { error } = await send('PATCH', `${resource}/${id}`, changes);
      if (error) return error;
      router.refresh();
    }
    setSaved(isChanged ? 'Saved.' : 'Nothing to change.');
    setEdit(null);
  };
  const remove = async () => {
    const { error } = await send('DELETE', `${resource}/${id}`);
    if (error) return error.replace('Not saved', 'Not deleted');
    router.replace(`/${resource}`);
    router.refresh();
  };

  return (
    <div className="entry">
      {edit && (
        <EntryForm
          label={`Edit ${name}`}
          submit={`Save ${noun}`}
          onSave={save}
          onCancel={() => setEdit(null)}
        >
          {fields(edit.draft, (draft) => setEdit({ ...edit, draft }))}
        </EntryForm>
      )}
      {isDeleting && !usedBy && (
        <EntryForm
          label={`Delete ${name}`}
          submit={`Delete ${name}`}
          danger
          onSave={remove}
          onCancel={() => setDeleting(false)}
        >
          <p>
            <b>Delete {name}?</b> It disappears for everyone, and this cannot be undone.
          </p>
        </EntryForm>
      )}
      {isDeleting && usedBy && (
        <div className="note-card" role="alert">
          <p>
            <b>{name} cannot be deleted yet.</b> It is still used by {usedBy}, listed on this page.
          </p>
          <p>{insteadOfDeleting}</p>
          <div className="buttons">
            <button type="button" autoFocus onClick={() => setDeleting(false)}>
              Close
            </button>
          </div>
        </div>
      )}
      {!edit && !isDeleting && (
        <div className="buttons">
          <button
            type="button"
            className="primary"
            ref={opener}
            onClick={() => {
              setSaved('');
              setEdit({ from: current, draft: current });
            }}
          >
            Edit {noun}
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => {
                setSaved('');
                setDeleting(true);
              }}
            >
              Delete
            </button>
          )}
        </div>
      )}
      <p className="saved" role="status">
        {saved}
      </p>
    </div>
  );
}

/** A text field for a name or a code, with its hint and the rule that makes it valid. */
export function TextField({
  id,
  name,
  value,
  onChange,
  problem = '',
  hint,
  warning,
  isCode,
  isNumeric,
  isRequired = true,
}: {
  id: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  /** What is wrong with the value: the browser shows it when someone tries to save. */
  problem?: string;
  hint?: string;
  /** Shown in place of the hint. Does not stop saving. */
  warning?: string | null;
  isCode?: boolean;
  isNumeric?: boolean;
  isRequired?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id}>
        {name}
        {!isRequired && ' (optional)'}
      </label>
      <input
        id={id}
        ref={(field) => field?.setCustomValidity(problem)}
        className={isCode ? 'number' : undefined}
        value={value}
        required={isRequired}
        inputMode={isNumeric ? 'numeric' : undefined}
        autoComplete="off"
        autoCapitalize={isCode ? 'characters' : 'words'}
        autoCorrect="off"
        spellCheck={false}
        aria-describedby={hint || warning ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {(hint || warning) && (
        <p id={`${id}-hint`} className={warning ? 'hint missing' : 'hint'} role="status">
          {warning ?? hint}
        </p>
      )}
    </div>
  );
}
