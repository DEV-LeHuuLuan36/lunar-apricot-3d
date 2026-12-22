import type { TreePayload } from '../types/tree';
import { isRecord, isTreeId, parseTreePayload } from '../state/validators';

export type ClaimResult = { kind: 'claimed'; openedAt: number } | { kind: 'conflict' };
export interface DeviceTreeIndex { treeId: string; title: string; envelopeCount: number; totalAmount: number; createdAt: number }

export interface TreeRepository {
  get(id: string): Promise<TreePayload | null>;
  publish(id: string, payload: TreePayload, deviceId: string): Promise<void>;
  claim(id: string, envId: string, deviceId: string): Promise<ClaimResult>;
  listDeviceTrees(deviceId: string): Promise<DeviceTreeIndex[]>;
}

const DEFAULT_RTDB_URL = 'https://lhl-total-default-rtdb.asia-southeast1.firebasedatabase.app';
const json = { 'content-type': 'application/json' };

function endpoint(path: string): string {
  const configured = (import.meta.env.VITE_FIREBASE_RTDB_URL as string | undefined)?.trim();
  const base = (configured || DEFAULT_RTDB_URL).replace(/\/$/, '');
  return `${base}/lunarApricot/${path}.json`;
}

function assertTreeId(id: string): void {
  if (!isTreeId(id)) throw new Error('Invalid tree link');
}

function throwForStatus(status: number, fallback: string): never {
  if (status === 401 || status === 403) {
    throw new Error('PERMISSION_DENIED');
  }
  throw new Error(fallback);
}

export class FirebaseTreeRepository implements TreeRepository {
  async get(id: string): Promise<TreePayload | null> {
    assertTreeId(id);
    const response = await fetch(endpoint(`trees/${id}`), { cache: 'no-store' });
    if (!response.ok) throwForStatus(response.status, 'Không thể tải cây mai');
    return parseTreePayload(await response.json());
  }

  async publish(id: string, payload: TreePayload, deviceId: string): Promise<void> {
    assertTreeId(id);
    const wirePayload = { ...payload, meta: { ...payload.meta, createdAt: { '.sv': 'timestamp' } } };
    const response = await fetch(endpoint(`trees/${id}`), {
      method: 'PUT',
      headers: json,
      body: JSON.stringify(wirePayload),
    });
    if (!response.ok) throwForStatus(response.status, 'Không thể xuất bản cây mai');
    const index = await fetch(endpoint(`devices/${deviceId}/trees/${id}`), {
      method: 'PUT',
      headers: json,
      body: JSON.stringify({
        treeId: id,
        title: payload.meta.title,
        envelopeCount: payload.meta.envelopeCount,
        totalAmount: payload.meta.totalAmount,
        createdAt: { '.sv': 'timestamp' },
      }),
    });
    if (!index.ok) throwForStatus(index.status, 'Không thể lưu cây vào danh sách của bạn');
  }

  async claim(id: string, envId: string, deviceId: string): Promise<ClaimResult> {
    assertTreeId(id);
    const response = await fetch(endpoint(`trees/${id}/claims/${envId}`), {
      method: 'PUT',
      headers: json,
      body: JSON.stringify({ openedAt: { '.sv': 'timestamp' }, claimedByDevice: deviceId }),
    });
    if (!response.ok) return { kind: 'conflict' };
    const saved: unknown = await response.json();
    return { kind: 'claimed', openedAt: isRecord(saved) && typeof saved.openedAt === 'number' ? saved.openedAt : Date.now() };
  }

  async listDeviceTrees(deviceId: string): Promise<DeviceTreeIndex[]> {
    const response = await fetch(endpoint(`devices/${deviceId}/trees`), { cache: 'no-store' });
    if (!response.ok) throwForStatus(response.status, 'Không thể tải danh sách cây');
    const data: unknown = await response.json();
    if (!isRecord(data)) return [];
    return Object.values(data)
      .filter(isRecord)
      .map(item => ({
        treeId: String(item.treeId ?? ''),
        title: String(item.title ?? ''),
        envelopeCount: Number(item.envelopeCount ?? 0),
        totalAmount: Number(item.totalAmount ?? 0),
        createdAt: Number(item.createdAt ?? 0),
      }))
      .filter(item => isTreeId(item.treeId));
  }
}

export class MockTreeRepository implements TreeRepository {
  private readonly trees = new Map<string, TreePayload>();
  private readonly devices = new Map<string, DeviceTreeIndex[]>();

  async get(id: string): Promise<TreePayload | null> {
    return this.trees.get(id) ?? null;
  }

  async publish(id: string, payload: TreePayload, deviceId: string): Promise<void> {
    if (this.trees.has(id)) throw new Error('Link already exists');
    this.trees.set(id, payload);
    this.devices.set(deviceId, [
      ...(this.devices.get(deviceId) ?? []),
      {
        treeId: id,
        title: payload.meta.title,
        envelopeCount: payload.meta.envelopeCount,
        totalAmount: payload.meta.totalAmount,
        createdAt: payload.meta.createdAt,
      },
    ]);
  }

  async claim(id: string, envId: string, deviceId: string): Promise<ClaimResult> {
    const tree = this.trees.get(id);
    if (!tree || !tree.envelopes[envId] || tree.claims?.[envId]) return { kind: 'conflict' };
    const openedAt = Date.now();
    tree.claims = { ...tree.claims, [envId]: { openedAt, claimedByDevice: deviceId } };
    return { kind: 'claimed', openedAt };
  }

  async listDeviceTrees(deviceId: string): Promise<DeviceTreeIndex[]> {
    return this.devices.get(deviceId) ?? [];
  }
}
