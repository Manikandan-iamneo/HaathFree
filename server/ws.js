// A small WebSocket server (RFC 6455) with no dependencies, enough for the
// voice stream between the rider's browser and this server: text frames,
// fragments, ping/pong and close. Messages over 2 MB are refused.
import { createHash } from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX = 2 * 1024 * 1024;

export function acceptWebSocket(req, socket, head, onConnect) {
  const key = req.headers['sec-websocket-key'];
  if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket') {
    socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    return;
  }
  const accept = createHash('sha1').update(key + GUID).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.setNoDelay(true);
  socket.setTimeout(0);
  const conn = new Connection(socket);
  socket.on('data', (d) => conn.feed(d));
  socket.on('close', () => conn.ended());
  socket.on('error', () => conn.ended());
  onConnect(conn);
  if (head?.length) conn.feed(head);
}

class Connection {
  constructor(socket) {
    this.socket = socket;
    this.buf = Buffer.alloc(0);
    this.parts = [];
    this.open = true;
    this.onmessage = null;
    this.onclose = null;
    this.done = false;
  }

  feed(data) {
    this.buf = this.buf.length ? Buffer.concat([this.buf, data]) : data;
    while (this.open && this.buf.length >= 2) {
      const b0 = this.buf[0];
      const b1 = this.buf[1];
      let len = b1 & 0x7f;
      let off = 2;
      if (len === 126) {
        if (this.buf.length < 4) return;
        len = this.buf.readUInt16BE(2);
        off = 4;
      } else if (len === 127) {
        if (this.buf.length < 10) return;
        const big = this.buf.readBigUInt64BE(2);
        if (big > BigInt(MAX)) { this.close(1009, 'message too big'); return; }
        len = Number(big);
        off = 10;
      }
      if (len > MAX) { this.close(1009, 'message too big'); return; }
      if (!(b1 & 0x80)) { this.close(1002, 'client frames must be masked'); return; }
      if (this.buf.length < off + 4 + len) return;
      const mask = this.buf.subarray(off, off + 4);
      const payload = Buffer.from(this.buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < len; i++) payload[i] ^= mask[i & 3];
      this.buf = this.buf.subarray(off + 4 + len);
      this.frame(Boolean(b0 & 0x80), b0 & 0x0f, payload);
    }
  }

  frame(fin, op, payload) {
    if (op === 0x8) { this.close(1000); return; }
    if (op === 0x9) { this.write(0xa, payload); return; }
    if (op === 0xa) return;
    if (op === 0x1 || op === 0x2) this.parts = [payload];
    else if (op === 0x0) this.parts.push(payload);
    else return;
    if (!fin) return;
    const msg = Buffer.concat(this.parts);
    this.parts = [];
    this.onmessage?.(msg.toString('utf8'));
  }

  write(op, payload) {
    if (!this.open || this.socket.destroyed) return;
    const len = payload.length;
    let head;
    if (len < 126) head = Buffer.from([0x80 | op, len]);
    else if (len < 65536) head = Buffer.from([0x80 | op, 126, len >> 8, len & 255]);
    else {
      head = Buffer.alloc(10);
      head[0] = 0x80 | op;
      head[1] = 127;
      head.writeBigUInt64BE(BigInt(len), 2);
    }
    this.socket.write(Buffer.concat([head, payload]));
  }

  send(text) { this.write(0x1, Buffer.from(String(text), 'utf8')); }

  close(code = 1000, reason = '') {
    if (!this.open) return;
    const r = Buffer.from(String(reason).slice(0, 120), 'utf8');
    const p = Buffer.alloc(2 + r.length);
    p.writeUInt16BE(code, 0);
    r.copy(p, 2);
    this.write(0x8, p);
    this.open = false;
    this.socket.end();
    this.ended(code);
  }

  ended(code = 1006) {
    if (this.done) return;
    this.done = true;
    this.open = false;
    this.onclose?.(code);
  }
}
