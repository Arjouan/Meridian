import type { Container as ContainerRecord, Port, Vessel } from '@app/shared';

export type { Port, Vessel };

/** GET /containers: the vessel and the port are included. */
export type Container = ContainerRecord & { vessel: Vessel | null; currentPort: Port | null };

export type PortCall = {
  id: string;
  sequence: number;
  plannedArrival: string | null;
  plannedDeparture: string | null;
  actualArrival?: string | null;
  actualDeparture?: string | null;
  port: Port;
};

/** GET /voyages: the vessel and the port calls are included, calls in sailing order. */
export type Voyage = {
  id: string;
  reference: string;
  status: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  vessel: Vessel;
  portCalls: PortCall[];
  /** Lets the API notice that someone else changed the voyage. Missing in the demo's data. */
  updatedAt?: string;
};
