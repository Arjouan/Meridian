'use client';

import type { ContainerStatus, ContainerType } from '@app/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { send } from '@/lib/api';
import {
  changed,
  cleanNumber,
  isNumber,
  numberWarning,
  placeWarning,
  STATUSES,
  TYPES,
} from '@/lib/container-rules';
import { label, place } from '@/lib/format';
import type { Container, Port, Vessel } from '@/lib/types';
import { EntryForm, useFocusBack } from './EntryForm';

type Places = { vessels: Vessel[]; ports: Port[] };
type Details = { isoNumber: string; type: ContainerType; ownerCode: string };
type State = { status: ContainerStatus; vesselId: string; currentPortId: string };

/** The owner is the first four letters of the number, unless someone says otherwise. */
const detailsBody = ({ isoNumber, type, ownerCode }: Details) => {
  const number = cleanNumber(isoNumber);
  return { isoNumber: number, type, ownerCode: cleanNumber(ownerCode) || number.slice(0, 4) };
};
const stateBody = ({ status, vesselId, currentPortId }: State) => ({
  status,
  vesselId: vesselId || null,
  currentPortId: currentPortId || null,
});

function DetailFields({ value, onChange }: { value: Details; onChange: (value: Details) => void }) {
  const number = cleanNumber(value.isoNumber);
  const numberField = useRef<HTMLInputElement>(null);
  const warning = numberWarning(number);

  useEffect(() => {
    numberField.current?.setCustomValidity(
      isNumber(number)
        ? ''
        : 'Enter 4 letters, the last one U, J or Z, then 7 digits. Example: MSCU 704531 2',
    );
  }, [number]);

  return (
    <>
      <div>
        <label htmlFor="container-number">Container number</label>
        <input
          id="container-number"
          ref={numberField}
          className="number"
          value={value.isoNumber}
          required
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby="container-number-hint"
          onChange={(e) => onChange({ ...value, isoNumber: e.target.value })}
        />
        <p id="container-number-hint" className={warning ? 'hint missing' : 'hint'} role="status">
          {warning ?? '4 letters and 7 digits, as painted on the container.'}
        </p>
      </div>
      <div>
        <label htmlFor="container-type">Type</label>
        <select
          id="container-type"
          value={value.type}
          onChange={(e) => onChange({ ...value, type: e.target.value as ContainerType })}
        >
          {TYPES.map((type) => (
            <option key={type} value={type}>
              {label(type)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="container-owner">Owner code (optional)</label>
        <input
          id="container-owner"
          className="number"
          value={value.ownerCode}
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby="container-owner-hint"
          onChange={(e) => onChange({ ...value, ownerCode: e.target.value })}
        />
        <p id="container-owner-hint" className="hint">
          Leave empty to use the first 4 letters of the number.
        </p>
      </div>
    </>
  );
}

function StateFields({
  value,
  onChange,
  vessels,
  ports,
}: Places & { value: State; onChange: (value: State) => void }) {
  return (
    <>
      <fieldset>
        <legend>Status</legend>
        <div className="choices">
          {STATUSES.map((status) => (
            <label key={status}>
              <input
                type="radio"
                name="container-status"
                checked={value.status === status}
                onChange={() => onChange({ ...value, status })}
              />
              {label(status)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="container-vessel">Vessel</label>
        <select
          id="container-vessel"
          value={value.vesselId}
          onChange={(e) => onChange({ ...value, vesselId: e.target.value })}
        >
          <option value="">No vessel</option>
          {vessels.map((vessel) => (
            <option key={vessel.id} value={vessel.id}>
              {vessel.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="container-port">Port</label>
        <select
          id="container-port"
          value={value.currentPortId}
          onChange={(e) => onChange({ ...value, currentPortId: e.target.value })}
        >
          <option value="">No port</option>
          {ports.map((port) => (
            <option key={port.id} value={port.id}>
              {place(port.name)}
            </option>
          ))}
        </select>
      </div>
      <p className="hint missing" role="status">
        {placeWarning(value.status, value.vesselId, value.currentPortId)}
      </p>
    </>
  );
}

const NEW_DETAILS: Details = { isoNumber: '', type: 'DRY_40', ownerCode: '' };
const NEW_STATE: State = { status: 'EMPTY', vesselId: '', currentPortId: '' };

/** On the list page: adds a container, and stays on the list to add the next one. */
export function AddContainer(places: Places) {
  const router = useRouter();
  const [isOpen, setOpen] = useState(false);
  const [details, setDetails] = useState(NEW_DETAILS);
  const [state, setState] = useState(NEW_STATE);
  const [saved, setSaved] = useState<ReactNode>(null);
  const opener = useRef<HTMLButtonElement>(null);
  useFocusBack(isOpen, opener);

  const save = async () => {
    const { item, error } = await send<Container>('POST', 'containers', {
      ...detailsBody(details),
      ...stateBody(state),
    });
    if (error || !item) return error;
    setSaved(
      <>
        Added <Link href={`/containers/${item.id}`}>{item.isoNumber}</Link>.
      </>,
    );
    // Containers often come in batches: the type, status and place carry over to the next one.
    setDetails({ ...details, isoNumber: '' });
    setOpen(false);
    router.refresh();
  };

  return (
    <div className="entry">
      {isOpen ? (
        <EntryForm
          label="Add a container"
          submit="Add container"
          onSave={save}
          onCancel={() => setOpen(false)}
        >
          <DetailFields value={details} onChange={setDetails} />
          <StateFields value={state} onChange={setState} {...places} />
        </EntryForm>
      ) : (
        <button
          type="button"
          className="primary"
          ref={opener}
          onClick={() => {
            setSaved(null);
            setOpen(true);
          }}
        >
          Add container
        </button>
      )}
      <p className="saved" role="status">
        {saved}
      </p>
    </div>
  );
}

/** On the container's page: a quick status update, the other details, and deleting. */
export function ContainerActions({
  container,
  canDelete,
  ...places
}: Places & { container: Container; canDelete: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState<'status' | 'details' | 'delete' | null>(null);
  const [saved, setSaved] = useState('');
  const [details, setDetails] = useState(NEW_DETAILS);
  const [state, setState] = useState(NEW_STATE);
  const opener = useRef<HTMLButtonElement>(null);
  useFocusBack(open !== null, opener);

  const { id, isoNumber, type, ownerCode } = container;
  const current = {
    details: {
      isoNumber,
      type,
      ownerCode: ownerCode === isoNumber.slice(0, 4) ? '' : (ownerCode ?? ''),
    },
    state: {
      status: container.status,
      vesselId: container.vessel?.id ?? '',
      currentPortId: container.currentPort?.id ?? '',
    },
  };

  const start = (form: 'status' | 'details' | 'delete') => {
    setSaved('');
    setDetails(current.details);
    setState(current.state);
    setOpen(form);
  };
  const cancel = () => setOpen(null);

  const save = async (changes: object) => {
    if (Object.keys(changes).length > 0) {
      const { error } = await send('PATCH', `containers/${id}`, changes);
      if (error) return error;
      router.refresh();
    }
    setSaved(Object.keys(changes).length > 0 ? 'Saved.' : 'Nothing to change.');
    setOpen(null);
  };
  const remove = async () => {
    const { error } = await send('DELETE', `containers/${id}`);
    if (error) return error.replace('Not saved', 'Not deleted');
    router.replace('/containers');
    router.refresh();
  };

  return (
    <div className="entry actions">
      {open === 'status' && (
        <EntryForm
          label={`Update the status of ${isoNumber}`}
          submit="Save status"
          onSave={() => save(changed(stateBody(current.state), stateBody(state)))}
          onCancel={cancel}
        >
          <StateFields value={state} onChange={setState} {...places} />
        </EntryForm>
      )}
      {open === 'details' && (
        <EntryForm
          label={`Edit ${isoNumber}`}
          submit="Save details"
          onSave={() => save(changed({ isoNumber, type, ownerCode }, detailsBody(details)))}
          onCancel={cancel}
        >
          <DetailFields value={details} onChange={setDetails} />
        </EntryForm>
      )}
      {open === 'delete' && (
        <EntryForm
          label={`Delete ${isoNumber}`}
          submit={`Delete ${isoNumber}`}
          danger
          onSave={remove}
          onCancel={cancel}
        >
          <p>
            <b>Delete {isoNumber}?</b> It disappears for everyone, and this cannot be undone.
          </p>
        </EntryForm>
      )}
      {open === null && (
        <div className="buttons">
          <button type="button" className="primary" ref={opener} onClick={() => start('status')}>
            Update status
          </button>
          <button type="button" onClick={() => start('details')}>
            Edit details
          </button>
          {canDelete && (
            <button type="button" onClick={() => start('delete')}>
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
