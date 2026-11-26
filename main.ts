import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const MAX_BYTES = 1048576;
const MAX_DIM = 1024;

function inspectImage(buf: Buffer): { kind: 'png' | 'jpeg'; width: number; height: number } | null {
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length >= 24 && buf.subarray(0, 8).equals(pngMagic) && buf.subarray(12, 16).toString('ascii') === 'IHDR') {
    return { kind: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let pos = 2;
    while (pos + 8 < buf.length) {
      if (buf[pos] !== 0xff) break;
      const marker = buf[pos + 1];
      if (marker === 0xc0 || marker === 0xc2) {
        return { kind: 'jpeg', width: buf.readUInt16BE(pos + 7), height: buf.readUInt16BE(pos + 5) };
      }
      const len = buf.readUInt16BE(pos + 2);
      if (len < 2) break;
      pos += 2 + len;
    }
  }
  return null;
}

function main(): void {
  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  const srcPath = new URL('./entry.png', import.meta.url);
  const dstPath = join(outDir, 'entry.png');

  const size = statSync(srcPath).size;
  if (size <= 0 || size > MAX_BYTES) {
    throw new Error(`Invalid entry size: ${size} bytes (max ${MAX_BYTES})`);
  }

  const raw = readFileSync(srcPath);
  const meta = inspectImage(raw);
  if (!meta) {
    throw new Error('Source entry.png must be a valid PNG or JPEG');
  }
  if (meta.width <= 0 || meta.height <= 0 || meta.width > MAX_DIM || meta.height > MAX_DIM) {
    throw new Error(`Image dimensions exceed ${MAX_DIM}x${MAX_DIM}: ${meta.width}x${meta.height}`);
  }

  mkdirSync(outDir, { recursive: true });
  copyFileSync(srcPath, dstPath);
}

main();
