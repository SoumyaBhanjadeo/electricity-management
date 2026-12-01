const BACKOFF_CAP_MS = 5 * 60 * 1000;

export function deviceId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `dev-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function isPermanent(status) {
  return status === 409 || status === 422 || (status >= 400 && status < 500 && status !== 408 && status !== 429);
}

export function settleAttempt(item, result, nowMs) {
  const message = result.message || 'Request failed.';
  const sameEquipment = item.kind === 'create_equipment'
    && result.status === 400
    && /already exists/i.test(message);
  if (result.ok || sameEquipment) {
    return {
      status: 'synced',
      attempts: item.attempts,
      next_attempt_at: item.next_attempt_at,
      last_error: null,
    };
  }

  const attempts = item.attempts + 1;
  if (isPermanent(result.status)) {
    return {
      status: 'failed',
      attempts,
      next_attempt_at: item.next_attempt_at,
      last_error: message,
    };
  }

  const delay = Math.min(BACKOFF_CAP_MS, 1000 * (2 ** (attempts - 1)));
  return {
    status: 'pending',
    attempts,
    next_attempt_at: new Date(nowMs + delay).toISOString(),
    last_error: message,
  };
}
