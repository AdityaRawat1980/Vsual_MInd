const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export function isValidObjectId(value: string): boolean {
  return OBJECT_ID_REGEX.test(value);
}

/**
 * Generates a valid 24-char hex MongoDB ObjectId-compatible string
 * usable both in browsers (offline creation) and Node.js.
 */
export function generateObjectId(): string {
  const bytes = new Uint8Array(12);
  const timestamp = Math.floor(Date.now() / 1000);
  bytes[0] = (timestamp >>> 24) & 0xff;
  bytes[1] = (timestamp >>> 16) & 0xff;
  bytes[2] = (timestamp >>> 8) & 0xff;
  bytes[3] = timestamp & 0xff;

  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes.subarray(4));
  } else {
    for (let i = 4; i < 12; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
