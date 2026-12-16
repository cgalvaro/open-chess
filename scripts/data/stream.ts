// Streaming helpers shared by the data pipelines. Everything here reads files
// in chunks, so multi gigabyte dumps never sit in memory.
//
// Node has zlib.createZstdDecompress but it rejects zstd skippable frames.
// Lichess dumps are written by pzstd: every frame (about 32 MiB decoded) is
// preceded by a skippable frame whose 4 byte payload is the compressed size of
// the frame that follows. We walk those headers ourselves and decode one frame
// at a time.
import { createReadStream, promises as fsp } from "node:fs";
import { zstdDecompress } from "node:zlib";
import { promisify } from "node:util";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";

const decompress = promisify(zstdDecompress);
const SKIPPABLE_MASK = 0xfffffff0;
const SKIPPABLE_MAGIC = 0x184d2a50;

/** Async iterator over the decompressed chunks of a .zst file (or a plain file). */
export async function* readChunks(path: string): AsyncGenerator<Buffer> {
  if (!path.endsWith(".zst")) {
    for await (const chunk of createReadStream(path, {
      highWaterMark: 1 << 20,
    })) {
      yield chunk as Buffer;
    }
    return;
  }
  const fh = await fsp.open(path, "r");
  try {
    const { size } = await fh.stat();
    const head = Buffer.alloc(8);
    let offset = 0;
    while (offset < size) {
      await fh.read(head, 0, 8, offset);
      const magic = head.readUInt32LE(0);
      const isSkippable = (magic & SKIPPABLE_MASK) >>> 0 === SKIPPABLE_MAGIC;
      const payload = head.readUInt32LE(4);
      if (isSkippable && payload === 4) {
        const sizeBuf = Buffer.alloc(4);
        await fh.read(sizeBuf, 0, 4, offset + 8);
        const frameLen = sizeBuf.readUInt32LE(0);
        const frame = Buffer.alloc(frameLen);
        await fh.read(frame, 0, frameLen, offset + 12);
        yield await decompress(frame);
        offset += 12 + frameLen;
      } else if (isSkippable) {
        offset += 8 + payload;
      } else {
        // Plain zstd file without skippable frames: stream the rest.
        const { createZstdDecompress } = await import("node:zlib");
        const stream = createReadStream(path, {
          start: offset,
          highWaterMark: 1 << 20,
        }).pipe(createZstdDecompress());
        for await (const chunk of stream) yield chunk as Buffer;
        return;
      }
    }
  } finally {
    await fh.close();
  }
}

/** Async iterator over the lines of a (possibly zstd compressed) text file. */
export const readLines = (path: string): AsyncIterable<string> =>
  createInterface({
    input: Readable.from(readChunks(path), { objectMode: false }),
    crlfDelay: Infinity,
  });
