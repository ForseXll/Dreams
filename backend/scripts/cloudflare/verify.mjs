import { crc32, deflateSync } from 'node:zlib';

function uint(value) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(value);
  return bytes;
}
function chunk(type, data) {
  const payload = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([uint(data.length), payload, uint(crc32(payload))]);
}

// Small opaque grayscale test image. No application data or image dependencies.
function fixture() {
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([uint(64), uint(32), Buffer.from([8, 0, 0, 0, 0])])),
    chunk('IDAT', deflateSync(Buffer.alloc(65 * 32))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export async function verify(api, url, bucket, check) {
  const key = 'items/' + crypto.randomUUID() + '/original.png';
  const path = bucket + '/objects/' + encodeURIComponent(key);
  const png = fixture();
  const read = async (part, status = 200) => {
    const res = await fetch(url + '/' + part, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
    console.log(part.startsWith('cdn-cgi') ? 'Transformation' : 'Worker', res.status,
      res.headers.get('content-type'), res.headers.get('cf-cache-status'), res.headers.get('cf-resized'));
    check(res.status === status, 'Unexpected HTTP status');
    return Buffer.from(await res.arrayBuffer());
  };
  await read('staging/' + key, 404);
  await api(path, 'PUT', png);
  try {
    check((await read(key)).equals(png), 'Original content mismatch');
    const variant = 'cdn-cgi/image/width=16,fit=scale-down,format=jpeg/' + key;
    for (let i = 0; i < 2; i++) {
      const data = await read(variant);
      // Read the height and width from a baseline or progressive JPEG frame.
      const frame = data.findIndex((byte, i) => byte === 255 && [192, 194].includes(data[i + 1]));
      check(data.readUInt16BE(0) === 0xffd8 && frame >= 0 &&
        data.readUInt16BE(frame + 5) === 8 && data.readUInt16BE(frame + 7) === 16, 'Expected 16x8 JPEG');
    }
  } finally {
    await api(path, 'DELETE');
    console.log('Removed synthetic R2 object');
  }
}
