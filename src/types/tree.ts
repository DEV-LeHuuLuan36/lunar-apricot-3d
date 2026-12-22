export interface Envelope { id: string; label: string; amount: number; wish: string; order: number }
export interface TreePayload { meta: { title: string; senderName: string; ownerDeviceId: string; createdAt: number; envelopeCount: number; totalAmount: number; hideAmountsBeforeOpen: boolean }; envelopes: Record<string, Envelope>; claims?: Record<string, { openedAt: number; claimedByDevice: string }> }
export interface Draft { title: string; senderName: string; hideAmountsBeforeOpen: boolean; envelopes: Envelope[] }
