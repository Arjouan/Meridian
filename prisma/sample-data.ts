// The sample fleet. The database seed inserts it, and the public demo of the web app shows it.
export const vessels = [
  { imo: '9703291', name: 'MSC Oscar', type: 'CONTAINER_SHIP', capacityTeu: 19224, flag: 'PA', status: 'IN_SERVICE' },
  { imo: '9454436', name: 'CMA CGM Marco Polo', type: 'CONTAINER_SHIP', capacityTeu: 16022, flag: 'FR', status: 'IN_SERVICE' },
  { imo: '9811000', name: 'Ever Given', type: 'CONTAINER_SHIP', capacityTeu: 20124, flag: 'PA', status: 'AT_PORT' },
  { imo: '9321483', name: 'Emma Maersk', type: 'CONTAINER_SHIP', capacityTeu: 15500, flag: 'DK', status: 'UNDER_MAINTENANCE' },
] as const;

export const ports = [
  { locode: 'NLRTM', name: 'Port of Rotterdam', country: 'NL', latitude: 51.95, longitude: 4.14 },
  { locode: 'FRLEH', name: 'Le Havre', country: 'FR', latitude: 49.48, longitude: 0.11 },
  { locode: 'SGSIN', name: 'Port of Singapore', country: 'SG', latitude: 1.26, longitude: 103.83 },
] as const;

// Containers point at a vessel (by IMO) and/or a port (by LOCODE); ids are looked up at seed time.
export const containers = [
  { isoNumber: 'MSCU7045312', type: 'DRY_40', ownerCode: 'MSCU', status: 'IN_TRANSIT', vesselImo: '9703291', portLocode: null },
  { isoNumber: 'CMAU1234565', type: 'HIGH_CUBE_40', ownerCode: 'CMAU', status: 'IN_YARD', vesselImo: null, portLocode: 'FRLEH' },
  { isoNumber: 'MSKU9070323', type: 'REEFER_40', ownerCode: 'MSKU', status: 'LOADED', vesselImo: '9321483', portLocode: 'NLRTM' },
  { isoNumber: 'TGHU3456789', type: 'DRY_20', ownerCode: 'TGHU', status: 'EMPTY', vesselImo: null, portLocode: null },
] as const;

// Voyages point at a vessel (by IMO); each port call points at a port (by LOCODE).
export const voyages = [
  {
    reference: 'VY000001',
    vesselImo: '9703291',
    status: 'COMPLETED',
    portCalls: [
      { sequence: 1, portLocode: 'SGSIN', plannedArrival: '2026-09-01T08:00:00Z', plannedDeparture: '2026-09-02T18:00:00Z' },
      { sequence: 2, portLocode: 'NLRTM', plannedArrival: '2026-09-28T06:00:00Z', plannedDeparture: '2026-09-29T20:00:00Z' },
    ],
  },
  {
    reference: 'VY000002',
    vesselImo: '9454436',
    status: 'COMPLETED',
    portCalls: [
      { sequence: 1, portLocode: 'FRLEH', plannedArrival: '2026-10-10T08:00:00Z', plannedDeparture: '2026-10-11T18:00:00Z' },
      { sequence: 2, portLocode: 'NLRTM', plannedArrival: '2026-10-13T06:00:00Z', plannedDeparture: '2026-10-14T20:00:00Z' },
    ],
  },
  {
    reference: 'VY000003',
    vesselImo: '9703291',
    status: 'IN_PROGRESS',
    portCalls: [
      { sequence: 1, portLocode: 'SGSIN', plannedArrival: '2026-12-02T08:00:00Z', plannedDeparture: '2026-12-04T18:00:00Z', actualArrival: '2026-12-02T07:50:00Z', actualDeparture: '2026-12-04T18:10:00Z' },
      { sequence: 2, portLocode: 'NLRTM', plannedArrival: '2026-12-30T06:00:00Z', plannedDeparture: '2026-12-31T20:00:00Z' },
    ],
  },
  {
    reference: 'VY000004',
    vesselImo: '9454436',
    status: 'IN_PROGRESS',
    portCalls: [
      { sequence: 1, portLocode: 'NLRTM', plannedArrival: '2026-12-13T08:00:00Z', plannedDeparture: '2026-12-14T18:00:00Z', actualArrival: '2026-12-13T08:10:00Z', actualDeparture: '2026-12-14T18:20:00Z' },
      { sequence: 2, portLocode: 'FRLEH', plannedArrival: '2026-12-15T16:00:00Z', plannedDeparture: '2026-12-17T06:00:00Z', actualArrival: '2026-12-15T16:30:00Z', actualDeparture: '2026-12-17T15:00:00Z' },
      { sequence: 3, portLocode: 'SGSIN', plannedArrival: '2027-01-11T06:00:00Z', plannedDeparture: '2027-01-12T20:00:00Z' },
    ],
  },
  {
    reference: 'VY000005',
    vesselImo: '9811000',
    status: 'PLANNED',
    portCalls: [
      { sequence: 1, portLocode: 'SGSIN', plannedArrival: '2026-12-24T08:00:00Z', plannedDeparture: '2026-12-29T18:00:00Z', actualArrival: '2026-12-24T08:20:00Z' },
      { sequence: 2, portLocode: 'NLRTM', plannedArrival: '2027-01-24T06:00:00Z', plannedDeparture: '2027-01-25T20:00:00Z' },
    ],
  },
] as const;
