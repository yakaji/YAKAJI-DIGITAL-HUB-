export function bytesToBase64(bytes: Uint8Array): string {
  if (!bytes || bytes.length === 0) return '';
  if (typeof btoa === 'function') {
    const chunkSize = 0x8000;
    const parts: string[] = [];
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      parts.push(String.fromCharCode(...slice));
    }
    return btoa(parts.join(''));
  }
  return Buffer.from(bytes).toString('base64');
}

function readViaFileReader(blob: Blob, label: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || '');
      const payload = value.includes(',') ? value.split(',')[1] : value;
      if (!payload && blob.size > 0) {
        reject(new Error(`Empty read result for ${label}`));
        return;
      }
      resolve(payload);
    };
    reader.onerror = () => reject(new Error(`Could not read ${label}.`));
    reader.readAsDataURL(blob);
  });
}

async function readViaObjectUrl(blob: Blob): Promise<string> {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function' || typeof fetch !== 'function') {
    return '';
  }
  const objectUrl = URL.createObjectURL(blob);
  try {
    const response = await fetch(objectUrl);
    if (!response.ok) return '';
    const buffer = await response.arrayBuffer();
    return bytesToBase64(new Uint8Array(buffer));
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function peekFileHeaderBytes(file: File, maxBytes = 128): Promise<Uint8Array | undefined> {
  if (!file || typeof file.slice !== 'function') return undefined;
  try {
    const slice = file.slice(0, maxBytes);
    if (typeof slice.arrayBuffer === 'function') {
      const buf = await slice.arrayBuffer();
      return new Uint8Array(buf);
    }
    const base64 = await readViaFileReader(slice, file.name || 'file');
    if (!base64) return undefined;
    const bin = atob(base64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return undefined;
  }
}

export async function readFileToBase64(file: Blob & { name?: string }): Promise<string> {
  const label = file?.name || 'selected file';
  if (!file || file.size === 0) {
    throw new Error(
      `Selected file${file?.name ? ` "${file.name}"` : ''} is empty or unavailable. Please re-select it from your device storage.`
    );
  }

  if (typeof file.arrayBuffer === 'function') {
    try {
      const buffer = await file.arrayBuffer();
      const base64 = bytesToBase64(new Uint8Array(buffer));
      if (base64) return base64;
    } catch {
      // Fall back to FileReader and Object URL fetch below if Android/WebView content URI fails arrayBuffer().
    }
  }

  try {
    const base64 = await readViaFileReader(file, label);
    if (base64) return base64;
  } catch {
    // Fall back to Object URL fetch below.
  }

  try {
    const base64 = await readViaObjectUrl(file);
    if (base64) return base64;
  } catch {
    // Throw clear guidance below.
  }

  throw new Error(
    `Could not read "${label}". If this photo or video is stored in a cloud album, save it to your device storage first and try again.`
  );
}
