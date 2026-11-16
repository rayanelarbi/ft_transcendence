import { Temporal as TemporalPolyfill } from '@js-temporal/polyfill';

declare global {
    var Temporal: typeof TemporalPolyfill;
}

if (!globalThis.Temporal) {
    globalThis.Temporal = TemporalPolyfill;
}

export {};