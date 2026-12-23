function inflateRaw(d) {
  let p = 0, b = 0, n = 0, o = new Uint8Array(Math.max(1024, d.length * 5)), ol = 0;
  const need = k => { while (n < k) { if (p >= d.length) throw new Error('eof'); b |= d[p++] << n; n += 8; } };
  const bits = k => { if (!k) return 0; need(k); const v = b & ((1 << k) - 1); b >>>= k; n -= k; return v; };
  const grow = k => { if (ol + k > o.length) { let L = o.length * 2; while (L < ol + k) L *= 2; const t = new Uint8Array(L); t.set(o); o = t; } };
  function build(lens) {
    const count = new Uint16Array(16), offs = new Uint16Array(16), sym = new Uint16Array(lens.length);
    for (let i = 0; i < lens.length; i++) count[lens[i]]++;
    count[0] = 0;
    for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + count[i - 1];
    for (let i = 0; i < lens.length; i++) if (lens[i]) sym[offs[lens[i]]++] = i;
    return { count, sym };
  }
  function dec(h) {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1);
      const c = h.count[len];
      if (code - first < c) return h.sym[index + code - first];
      index += c; first += c; first <<= 1; code <<= 1;
    }
    throw new Error('bad code');
  }
  const LB = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
  const LE = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
  const DB = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
  const DE = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  const ORD = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
  let fl = null, fd = null, last = 0;
  while (!last) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      b = 0; n = 0;
      const len = d[p] | (d[p + 1] << 8); p += 4;
      grow(len); for (let i = 0; i < len; i++) o[ol++] = d[p++];
      continue;
    }
    let lh, dh;
    if (type === 1) {
      if (!fl) {
        const l = new Uint8Array(288);
        for (let i = 0; i < 144; i++) l[i] = 8; for (let i = 144; i < 256; i++) l[i] = 9;
        for (let i = 256; i < 280; i++) l[i] = 7; for (let i = 280; i < 288; i++) l[i] = 8;
        fl = build(l); fd = build(new Uint8Array(30).fill(5));
      }
      lh = fl; dh = fd;
    } else if (type === 2) {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4;
      const cl = new Uint8Array(19);
      for (let i = 0; i < nc; i++) cl[ORD[i]] = bits(3);
      const ch = build(cl);
      const lens = new Uint8Array(nl + nd);
      for (let i = 0; i < nl + nd;) {
        const s = dec(ch);
        if (s < 16) lens[i++] = s;
        else {
          let rep, v = 0;
          if (s === 16) { v = lens[i - 1]; rep = 3 + bits(2); }
          else if (s === 17) rep = 3 + bits(3);
          else rep = 11 + bits(7);
          while (rep--) lens[i++] = v;
        }
      }
      lh = build(lens.subarray(0, nl)); dh = build(lens.subarray(nl));
    } else throw new Error('bad block');
    for (;;) {
      const s = dec(lh);
      if (s < 256) { grow(1); o[ol++] = s; }
      else if (s === 256) break;
      else {
        const li = s - 257, len = LB[li] + bits(LE[li]);
        const di = dec(dh), dist = DB[di] + bits(DE[di]);
        grow(len);
        for (let i = 0; i < len; i++) { o[ol] = o[ol - dist]; ol++; }
      }
    }
  }
  return o.subarray(0, ol);
}
