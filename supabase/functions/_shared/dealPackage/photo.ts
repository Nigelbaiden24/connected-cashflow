// Reads just enough of a JPEG or PNG to place it in a document. Other formats (WebP, AVIF) return null.
export interface Photo { kind: "jpg" | "png"; bytes: Uint8Array; width: number; height: number; channels: number; idat?: Uint8Array }

export function readPhoto(b: Uint8Array): Photo | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    if (b[0] === 0xff && b[1] === 0xd8) {
      for (let i = 2; i < b.length - 9;) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1]!;
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return ok({ kind: "jpg", bytes: b, height: v.getUint16(i + 5), width: v.getUint16(i + 7), channels: b[i + 9]! });
        i += m === 0xff ? 1 : (m >= 0xd0 && m <= 0xd9) || m === 1 ? 2 : 2 + v.getUint16(i + 2);
      }
      return null;
    }
    if (v.getUint32(0) === 0x89504e47) {
      const width = v.getUint32(16), height = v.getUint32(20), depth = b[24], type = b[25], interlace = b[28];
      const parts: Uint8Array[] = []; let clear = false;
      for (let i = 8; i + 12 <= b.length;) {
        const n = v.getUint32(i), name = String.fromCharCode(...b.subarray(i + 4, i + 8));
        if (name === "IDAT") parts.push(b.subarray(i + 8, i + 8 + n)); if (name === "tRNS") clear = true; if (name === "IEND") break;
        i += 12 + n;
      }
      const channels = type === 0 ? 1 : 3, plain = depth === 8 && (type === 0 || type === 2) && interlace === 0 && !clear;
      let idat: Uint8Array | undefined;
      if (plain) { idat = new Uint8Array(parts.reduce((t, p) => t + p.length, 0)); let o = 0; for (const p of parts) { idat.set(p, o); o += p.length; } }
      return ok({ kind: "png", bytes: b, width, height, channels, idat });
    }
  } catch { /* damaged file */ }
  return null;
}
const ok = (p: Photo) => (p.width >= 200 && p.height >= 120 && p.width <= 12_000 && p.height <= 12_000 ? p : null);
