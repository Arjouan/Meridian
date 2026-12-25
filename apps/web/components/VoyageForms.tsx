'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { send } from '@/lib/api';
import { label, place } from '@/lib/format';
import type { Port, Vessel, Voyage } from '@/lib/types';
import {
  draftCalls,
  missingDates,
  newCall,
  nextReference,
  overlapping,
  planBody,
  planProblem,
  type CallDraft,
} from '@/lib/voyage-plan';
import { EntryForm, useFocusBack } from './EntryForm';

type Choices = { vessels: Vessel[]; ports: Port[]; voyages: Voyage[] };
type Draft = { reference: string; vesselId: string; status: Voyage['status']; calls: CallDraft[] };

const STATUSES: Voyage['status'][] = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

function VoyageFields({
  value,
  onChange,
  vessels,
  ports,
  voyages,
  ownId,
}: Choices & { value: Draft; onChange: (value: Draft) => void; ownId?: string }) {
  return (
    <>
      <div>
        <label htmlFor="voyage-reference">Reference</label>
        <input
          id="voyage-reference"
          value={value.reference}
          required
          pattern=".*\S.*"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          onChange={(e) => onChange({ ...value, reference: e.target.value })}
        />
      </div>
      <div>
        <label htmlFor="voyage-vessel">Vessel</label>
        <select
          id="voyage-vessel"
          value={value.vesselId}
          required
          onChange={(e) => onChange({ ...value, vesselId: e.target.value })}
        >
          <option value="">Choose a vessel</option>
          {vessels.map((vessel) => (
            <option key={vessel.id} value={vessel.id}>
              {vessel.name}
            </option>
          ))}
        </select>
      </div>
      {ownId && (
        <div>
          <label htmlFor="voyage-status">Status</label>
          <select
            id="voyage-status"
            value={value.status}
            aria-describedby="voyage-status-hint"
            onChange={(e) => onChange({ ...value, status: e.target.value as Voyage['status'] })}
          >
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {label(status)}
              </option>
            ))}
          </select>
          <p id="voyage-status-hint" className="hint">
            Recording arrivals and departures updates this for you. Change it here to cancel a
            voyage.
          </p>
        </div>
      )}
      <CallFields
        calls={value.calls}
        onChange={(calls) => onChange({ ...value, calls })}
        ports={ports}
      />
      <p className="hint missing" role="status">
        {overlapping(voyages, value.vesselId, value.calls, ownId)}
      </p>
      <p className="hint" role="status">
        {missingDates(value.calls)}
      </p>
    </>
  );
}

function CallFields({
  calls,
  onChange,
  ports,
}: {
  calls: CallDraft[];
  onChange: (calls: CallDraft[]) => void;
  ports: Port[];
}) {
  const [added, setAdded] = useState('');
  const addButton = useRef<HTMLButtonElement>(null);
  const change = (key: string, part: Partial<CallDraft>) =>
    onChange(calls.map((call) => (call.key === key ? { ...call, ...part } : call)));

  const add = () => {
    const call = newCall();
    setAdded(call.key);
    onChange([...calls, call]);
  };
  const remove = (key: string) => {
    onChange(calls.filter((call) => call.key !== key));
    addButton.current?.focus();
  };
  const moveUp = (i: number) => {
    const next = [...calls];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  };

  return (
    <>
      {calls.map((call, i) => {
        const n = i + 1;
        const id = `call-${call.key}`;
        return (
          <fieldset key={call.key} className="call">
            <legend>Port call {n}</legend>
            <div>
              <label htmlFor={`${id}-port`}>Port</label>
              <select
                id={`${id}-port`}
                value={call.portId}
                required
                disabled={call.recorded}
                autoFocus={call.key === added}
                onChange={(e) => change(call.key, { portId: e.target.value })}
              >
                <option value="">Choose a port</option>
                {ports.map((port) => (
                  <option key={port.id} value={port.id}>
                    {place(port.name)}
                  </option>
                ))}
              </select>
              {call.recorded && (
                <p className="hint">
                  This call has recorded times, so its port and place are fixed.
                </p>
              )}
            </div>
            <div className="pair">
              {(['arrive', 'depart'] as const).map((field) => (
                <div key={field}>
                  <label htmlFor={`${id}-${field}`}>
                    Planned {field === 'arrive' ? 'arrival' : 'departure'} (UTC)
                  </label>
                  <input
                    id={`${id}-${field}`}
                    type="datetime-local"
                    max="9999-12-31T23:59"
                    value={call[field]}
                    onChange={(e) => change(call.key, { [field]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            {!call.recorded && (i > 0 || calls.length > 2) && (
              <div className="buttons">
                {i > 0 && !calls[i - 1].recorded && (
                  <button
                    type="button"
                    aria-label={`Move port call ${n} up`}
                    onClick={() => moveUp(i)}
                  >
                    Move up
                  </button>
                )}
                {calls.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Remove port call ${n}`}
                    onClick={() => remove(call.key)}
                  >
                    Remove
                  </button>
                )}
              </div>
            )}
          </fieldset>
        );
      })}
      <button type="button" ref={addButton} onClick={add}>
        Add a port call
      </button>
    </>
  );
}

/** On the list page: plans a new voyage, then opens it. */
export function AddVoyage(choices: Choices) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  useFocusBack(draft !== null, opener);

  const open = () =>
    setDraft({
      reference: nextReference(choices.voyages),
      vesselId: '',
      status: 'PLANNED',
      calls: draftCalls(),
    });
  const save = async () => {
    if (!draft) return;
    const problem = planProblem(draft.calls, choices.ports);
    if (problem) return problem;
    const { item, error } = await send<Voyage>('POST', 'voyages', {
      reference: draft.reference.trim(),
      vesselId: draft.vesselId,
      portCalls: planBody(draft.calls),
    });
    if (error || !item) return error;
    router.push(`/voyages/${item.id}`);
    router.refresh();
  };

  return (
    <div className="entry wide">
      {draft ? (
        <EntryForm
          label="Add a voyage"
          submit="Add voyage"
          onSave={save}
          onCancel={() => setDraft(null)}
        >
          <VoyageFields value={draft} onChange={setDraft} {...choices} />
        </EntryForm>
      ) : (
        <button type="button" className="primary" ref={opener} onClick={open}>
          Add voyage
        </button>
      )}
    </div>
  );
}

/** On the voyage's page: changes the plan, or deletes the voyage. */
export function VoyageActions({
  voyage,
  canDelete,
  ...choices
}: Choices & { voyage: Voyage; canDelete: boolean }) {
  const router = useRouter();
  // The voyage as it was when the form opened: what is sent is the difference with it.
  const [edit, setEdit] = useState<{ from: Voyage; draft: Draft } | null>(null);
  const [isDeleting, setDeleting] = useState(false);
  const [saved, setSaved] = useState('');
  const opener = useRef<HTMLButtonElement>(null);
  useFocusBack(edit !== null || isDeleting, opener);

  const open = () => {
    setSaved('');
    setEdit({
      from: voyage,
      draft: {
        reference: voyage.reference,
        vesselId: voyage.vessel.id,
        status: voyage.status,
        calls: draftCalls(voyage),
      },
    });
  };

  const save = async () => {
    if (!edit) return;
    const { from, draft } = edit;
    const problem = planProblem(draft.calls, choices.ports);
    if (problem) return problem;

    const reference = draft.reference.trim();
    const portCalls = planBody(draft.calls);
    const changes = {
      ...(reference !== from.reference && { reference }),
      ...(draft.vesselId !== from.vessel.id && { vesselId: draft.vesselId }),
      ...(draft.status !== from.status && { status: draft.status }),
      ...(JSON.stringify(portCalls) !== JSON.stringify(planBody(draftCalls(from))) && {
        portCalls,
      }),
    };
    if (Object.keys(changes).length > 0) {
      const { error } = await send('PATCH', `voyages/${from.id}`, {
        ...changes,
        updatedAt: from.updatedAt,
      });
      if (error) return error;
      router.refresh();
    }
    setSaved(Object.keys(changes).length > 0 ? 'Saved.' : 'Nothing to change.');
    setEdit(null);
  };
  const remove = async () => {
    const { error } = await send('DELETE', `voyages/${voyage.id}`);
    if (error) return error.replace('Not saved', 'Not deleted');
    router.replace('/voyages');
    router.refresh();
  };

  return (
    <div className="entry wide">
      {edit && (
        <EntryForm
          label={`Edit ${voyage.reference}`}
          submit="Save voyage"
          onSave={save}
          onCancel={() => setEdit(null)}
        >
          <VoyageFields
            value={edit.draft}
            onChange={(draft) => setEdit({ ...edit, draft })}
            ownId={voyage.id}
            {...choices}
          />
        </EntryForm>
      )}
      {isDeleting && (
        <EntryForm
          label={`Delete ${voyage.reference}`}
          submit={`Delete ${voyage.reference}`}
          danger
          onSave={remove}
          onCancel={() => setDeleting(false)}
        >
          <p>
            <b>Delete {voyage.reference}?</b> Its port calls and recorded times are deleted too, and
            this cannot be undone. To keep the record, edit the voyage and set its status to
            Cancelled.
          </p>
        </EntryForm>
      )}
      {!edit && !isDeleting && (
        <div className="buttons">
          <button type="button" ref={opener} onClick={open}>
            Edit voyage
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
