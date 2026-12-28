import type { Snapshot } from '../../shared/types.ts';

export const live = $state<{ snapshot: Snapshot | null; lost: boolean; now: number }>({ snapshot: null, lost: false, now: Date.now() });

export function connect(): void {
  const events = new EventSource('/api/events');
  events.onmessage = (e) => {
    live.snapshot = JSON.parse(e.data);
    live.lost = false;
  };
  events.onerror = () => {
    live.lost = true;
  };
  setInterval(() => (live.now = Date.now()), 5000);
}

export async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong.');
  return data;
}

export const officeLink = (office: string, person?: string): string => `#/office/${encodeURIComponent(office)}${person ? `/${encodeURIComponent(person)}` : ''}`;
