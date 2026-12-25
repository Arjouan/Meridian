'use client';

import { isLocode, parseAngle } from '@/lib/fleet-rules';
import { place, position } from '@/lib/format';
import type { Port } from '@/lib/types';
import { AddRecord, RecordActions, TextField } from './RecordForms';

type Draft = { name: string; locode: string; latitude: string; longitude: string };

const EMPTY: Draft = { name: '', locode: '', latitude: '', longitude: '' };

/** LOCODEs are often written with a space: "NL RTM". */
const cleanLocode = (typed: string) => typed.toUpperCase().replace(/\s/g, '');

const body = ({ name, locode, latitude, longitude }: Draft) => ({
  name: name.trim(),
  locode: cleanLocode(locode),
  // A LOCODE starts with the country, so there is no need to ask for it.
  country: cleanLocode(locode).slice(0, 2),
  latitude: parseAngle(latitude, 'latitude'),
  longitude: parseAngle(longitude, 'longitude'),
});

const fields = (draft: Draft, onChange: (draft: Draft) => void) => {
  const latitude = parseAngle(draft.latitude, 'latitude');
  const longitude = parseAngle(draft.longitude, 'longitude');
  return (
    <>
      <TextField
        id="port-name"
        name="Name"
        value={draft.name}
        problem={draft.name.trim() ? '' : 'Enter the name of the port.'}
        onChange={(name) => onChange({ ...draft, name })}
      />
      <TextField
        id="port-locode"
        name="LOCODE"
        value={draft.locode}
        isCode
        problem={
          isLocode(cleanLocode(draft.locode)) ? '' : 'Enter 5 characters, for example NLRTM.'
        }
        hint="2 letters for the country and 3 for the place, for example NLRTM."
        onChange={(locode) => onChange({ ...draft, locode })}
      />
      <div className="pair">
        <TextField
          id="port-latitude"
          name="Latitude"
          value={draft.latitude}
          problem={latitude === null ? 'Enter a latitude, for example 51.95 or 51°57′ N.' : ''}
          hint="51.95 or 51°57′ N"
          onChange={(value) => onChange({ ...draft, latitude: value })}
        />
        <TextField
          id="port-longitude"
          name="Longitude"
          value={draft.longitude}
          problem={longitude === null ? 'Enter a longitude, for example 4.14 or 4°08′ E.' : ''}
          hint="4.14 or 4°08′ E"
          onChange={(value) => onChange({ ...draft, longitude: value })}
        />
      </div>
      <p className="hint" role="status">
        {latitude !== null && longitude !== null && `Position: ${position(latitude, longitude)}`}
      </p>
    </>
  );
};

export const AddPort = () => (
  <AddRecord resource="ports" noun="port" empty={EMPTY} body={body} fields={fields} />
);

export const PortActions = ({
  port,
  usedBy,
  canDelete,
}: {
  port: Port;
  usedBy: string | null;
  canDelete: boolean;
}) => (
  <RecordActions
    resource="ports"
    id={port.id}
    name={place(port.name)}
    noun="port"
    current={{
      name: port.name,
      locode: port.locode,
      latitude: String(port.latitude),
      longitude: String(port.longitude),
    }}
    usedBy={usedBy}
    canDelete={canDelete}
    insteadOfDeleting="Change or delete those first. To correct a mistake in the port itself, edit it instead."
    body={body}
    fields={fields}
  />
);
