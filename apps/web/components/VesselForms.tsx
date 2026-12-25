'use client';

import type { VesselStatus, VesselType } from '@app/shared';
import { cleanImo, imoWarning, VESSEL_STATUSES, VESSEL_TYPES } from '@/lib/fleet-rules';
import { label } from '@/lib/format';
import type { Vessel } from '@/lib/types';
import { AddRecord, RecordActions, TextField } from './RecordForms';

type Draft = {
  name: string;
  imo: string;
  type: VesselType;
  capacity: string;
  flag: string;
  status: VesselStatus;
};

const EMPTY: Draft = {
  name: '',
  imo: '',
  type: 'CONTAINER_SHIP',
  capacity: '',
  flag: '',
  status: 'IN_SERVICE',
};

/** "19,224" or "19 224" → "19224" */
const cleanCapacity = (typed: string) => typed.replace(/[\s,.’']/g, '');
const cleanFlag = (typed: string) => typed.trim().toUpperCase();

const body = ({ name, imo, type, capacity, flag, status }: Draft) => ({
  name: name.trim(),
  imo: cleanImo(imo),
  type,
  capacityTeu: capacity.trim() ? Number(cleanCapacity(capacity)) : null,
  flag: cleanFlag(flag) || null,
  status,
});

const fields = (draft: Draft, onChange: (draft: Draft) => void) => (
  <>
    <TextField
      id="vessel-name"
      name="Name"
      value={draft.name}
      problem={draft.name.trim() ? '' : 'Enter the name of the vessel.'}
      onChange={(name) => onChange({ ...draft, name })}
    />
    <TextField
      id="vessel-imo"
      name="IMO number"
      value={draft.imo}
      isNumeric
      problem={/^\d{7}$/.test(cleanImo(draft.imo)) ? '' : 'Enter the 7 digits of the IMO number.'}
      hint="7 digits, as painted on the hull."
      warning={imoWarning(cleanImo(draft.imo))}
      onChange={(imo) => onChange({ ...draft, imo })}
    />
    <div>
      <label htmlFor="vessel-type">Type</label>
      <select
        id="vessel-type"
        value={draft.type}
        onChange={(e) => onChange({ ...draft, type: e.target.value as VesselType })}
      >
        {VESSEL_TYPES.map((type) => (
          <option key={type} value={type}>
            {label(type)}
          </option>
        ))}
      </select>
    </div>
    <TextField
      id="vessel-capacity"
      name="Capacity in TEU"
      value={draft.capacity}
      isNumeric
      isRequired={false}
      problem={
        /^\d{0,6}$/.test(cleanCapacity(draft.capacity))
          ? ''
          : 'Enter a whole number, for example 19224.'
      }
      onChange={(capacity) => onChange({ ...draft, capacity })}
    />
    <TextField
      id="vessel-flag"
      name="Flag"
      value={draft.flag}
      isCode
      isRequired={false}
      problem={
        /^([A-Z]{2})?$/.test(cleanFlag(draft.flag))
          ? ''
          : 'Enter the 2 letters of the country, for example PA.'
      }
      hint="2-letter country code, for example PA for Panama."
      onChange={(flag) => onChange({ ...draft, flag })}
    />
    <fieldset>
      <legend>Status</legend>
      <div className="choices">
        {VESSEL_STATUSES.map((status) => (
          <label key={status}>
            <input
              type="radio"
              name="vessel-status"
              checked={draft.status === status}
              onChange={() => onChange({ ...draft, status })}
            />
            {label(status)}
          </label>
        ))}
      </div>
    </fieldset>
  </>
);

export const AddVessel = () => (
  <AddRecord resource="vessels" noun="vessel" empty={EMPTY} body={body} fields={fields} />
);

export const VesselActions = ({
  vessel,
  usedBy,
  canDelete,
}: {
  vessel: Vessel;
  usedBy: string | null;
  canDelete: boolean;
}) => (
  <RecordActions
    resource="vessels"
    id={vessel.id}
    name={vessel.name}
    noun="vessel"
    current={{
      name: vessel.name,
      imo: vessel.imo,
      type: vessel.type,
      capacity: vessel.capacityTeu?.toString() ?? '',
      flag: vessel.flag ?? '',
      status: vessel.status,
    }}
    usedBy={usedBy}
    canDelete={canDelete}
    insteadOfDeleting="To take the ship out of use and keep its history, edit it and set its status to Laid up."
    body={body}
    fields={fields}
  />
);
