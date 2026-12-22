import type { RawQuestion } from '../types/quiz';

// Offline ZIP Inflate implementation for reading .docx files directly in browser
const inflate = (() => {
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  interface HuffmanTable {
    count: Uint16Array;
    symbol: Uint16Array;
  }

  function build(lengths: Uint8Array, n: number): HuffmanTable {
    const count = new Uint16Array(16);
    const symbol = new Uint16Array(n);
    const offs = new Uint16Array(16);
    for (let i = 0; i < n; i++) count[lengths[i]]++;
    count[0] = 0;
    for (let l = 1; l < 15; l++) offs[l + 1] = offs[l] + count[l];
    for (let s = 0; s < n; s++) if (lengths[s]) symbol[offs[lengths[s]]++] = s;
    return { count, symbol };
  }

  let fixedL: HuffmanTable | null = null;
  let fixedD: HuffmanTable | null = null;

  function ensureFixedTables() {
    if (!fixedL || !fixedD) {
      const l = new Uint8Array(288);
      for (let i = 0; i < 144; i++) l[i] = 8;
      for (let i = 144; i < 256; i++) l[i] = 9;
      for (let i = 256; i < 280; i++) l[i] = 7;
      for (let i = 280; i < 288; i++) l[i] = 8;
      fixedL = build(l, 288);
      fixedD = build(new Uint8Array(30).fill(5), 30);
    }
  }

  return function runInflate(src: Uint8Array, sizeHint: number): Uint8Array {
    let pos = 0;
    let bitBuf = 0;
    let bitCnt = 0;
    let out = new Uint8Array(Math.max(sizeHint || 0, src.length * 4, 1024));
    let op = 0;

    function bits(n: number): number {
      while (bitCnt < n) {
        if (pos >= src.length) throw new Error('Dữ liệu nén bị cụt');
        bitBuf |= src[pos++] << bitCnt;
        bitCnt += 8;
      }
      const v = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCnt -= n;
      return v;
    }

    function decode(h: HuffmanTable): number {
      let code = 0;
      let first = 0;
      let index = 0;
      for (let len = 1; len <= 15; len++) {
        code |= bits(1);
        const c = h.count[len];
        if (code - c < first) return h.symbol[index + (code - first)];
        index += c;
        first += c;
        first <<= 1;
        code <<= 1;
      }
      throw new Error('Mã Huffman không hợp lệ');
    }

    function ensure(n: number) {
      if (op + n > out.length) {
        const next = new Uint8Array(Math.max(out.length * 2, op + n));
        next.set(out.subarray(0, op));
        out = next;
      }
    }

    function codes(lc: HuffmanTable, dc: HuffmanTable) {
      for (;;) {
        let sym = decode(lc);
        if (sym < 256) {
          ensure(1);
          out[op++] = sym;
        } else if (sym === 256) {
          return;
        } else {
          sym -= 257;
          if (sym >= 29) throw new Error('Mã độ dài không hợp lệ');
          const len = LB[sym] + bits(LE[sym]);
          const ds = decode(dc);
          const dist = DB[ds] + bits(DE[ds]);
          if (dist > op) throw new Error('Khoảng cách không hợp lệ');
          ensure(len);
          for (let i = 0; i < len; i++, op++) out[op] = out[op - dist];
        }
      }
    }

    let last = 0;
    do {
      last = bits(1);
      const type = bits(2);
      if (type === 0) {
        bitBuf = 0;
        bitCnt = 0;
        const len = src[pos] | (src[pos + 1] << 8);
        pos += 4;
        ensure(len);
        out.set(src.subarray(pos, pos + len), op);
        op += len;
        pos += len;
      } else if (type === 1) {
        ensureFixedTables();
        codes(fixedL!, fixedD!);
      } else if (type === 2) {
        const nlen = bits(5) + 257;
        const ndist = bits(5) + 1;
        const ncode = bits(4) + 4;
        const lengths = new Uint8Array(320);
        for (let i = 0; i < ncode; i++) lengths[ORDER[i]] = bits(3);
        const lencode = build(lengths, 19);
        const lens = new Uint8Array(320);
        let idx = 0;
        while (idx < nlen + ndist) {
          const sym = decode(lencode);
          if (sym < 16) {
            lens[idx++] = sym;
          } else {
            let prev = 0;
            let rep = 0;
            if (sym === 16) {
              prev = lens[idx - 1];
              rep = 3 + bits(2);
            } else if (sym === 17) {
              rep = 3 + bits(3);
            } else {
              rep = 11 + bits(7);
            }
            while (rep--) lens[idx++] = prev;
          }
        }
        codes(build(lens.subarray(0, nlen), nlen), build(lens.subarray(nlen), ndist));
      } else {
        throw new Error('Khối nén không hợp lệ');
      }
    } while (!last);

    return out.subarray(0, op);
  };
})();

function readZipEntry(buf: ArrayBuffer, wanted: string, optional = false): Uint8Array | null {
  const u8 = new Uint8Array(buf);
  const dv = new DataView(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Đây không phải file .docx hợp lệ');

  const total = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();

  for (let n = 0; n < total; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const usize = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true);
    const elen = dv.getUint16(p + 30, true);
    const clen = dv.getUint16(p + 32, true);
    const lho = dv.getUint32(p + 42, true);
    const name = decoder.decode(u8.subarray(p + 46, p + 46 + nlen));

    if (name.replace(/\\/g, '/').toLowerCase() === wanted.toLowerCase()) {
      const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
      const data = u8.subarray(start, start + csize);
      if (method === 0) return data;
      if (method === 8) return inflate(data, usize);
      throw new Error('Kiểu nén không được hỗ trợ');
    }
    p += 46 + nlen + elen + clen;
  }

  if (optional) return null;
  throw new Error('Không tìm thấy nội dung văn bản trong file');
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const f = new FileReader();
    f.onload = () => res(String(f.result));
    f.onerror = rej;
    f.readAsDataURL(blob);
  });
}

function sniffMime(b: Uint8Array): string | null {
  if (b.length < 12) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif';
  if (b[0] === 0x42 && b[1] === 0x4d) return 'image/bmp';
  if (
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50
  ) {
    return 'image/webp';
  }
  const head = new TextDecoder().decode(b.subarray(0, 200)).toLowerCase();
  if (head.includes('<svg')) return 'image/svg+xml';
  return null;
}

async function bytesToDataUrl(bytes: Uint8Array): Promise<string> {
  const mime = sniffMime(bytes);
  if (!mime) throw new Error('định dạng hình không được trình duyệt hỗ trợ (EMF/WMF/TIFF?)');
  const blob = new Blob([bytes.slice()], { type: mime });
  if (mime === 'image/svg+xml') return blobToDataUrl(blob);
  const raw = await blobToDataUrl(blob);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('không giải mã được hình'));
      i.src = raw;
    });
    const MAXW = 720;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (bytes.length <= 60000 && w <= MAXW && mime !== 'image/bmp') return raw;
    const sc = Math.min(1, MAXW / w);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * sc));
    c.height = Math.max(1, Math.round(h * sc));
    const g = c.getContext('2d');
    if (!g) return raw;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  } catch (e) {
    if (bytes.length <= 400000) return raw;
    throw e;
  }
}

interface ImageLoadResult {
  images: Record<string, string>;
  errors: Record<string, string>;
}

async function loadDocImages(buf: ArrayBuffer): Promise<ImageLoadResult> {
  const images: Record<string, string> = {};
  const errors: Record<string, string> = {};
  try {
    const relBytes = readZipEntry(buf, 'word/_rels/document.xml.rels', true);
    if (!relBytes) return { images, errors };
    const doc = new DOMParser().parseFromString(new TextDecoder('utf-8').decode(relBytes), 'text/xml');
    const rels = Array.from(doc.getElementsByTagName('Relationship'));
    for (const r of rels) {
      const id = r.getAttribute('Id') || '';
      const type = r.getAttribute('Type') || '';
      if (!id) continue;
      if (r.getAttribute('TargetMode') === 'External') {
        errors[id] = 'hình liên kết ngoài, chưa nhúng trong file';
        continue;
      }
      let t = (r.getAttribute('Target') || '').replace(/^\//, '').replace(/^(\.\.\/)+/, '');
      try {
        t = decodeURIComponent(t);
      } catch {
        // ignore decode error
      }
      const path = t.startsWith('word/') ? t : 'word/' + t;
      if (
        !/\/(image|oleObject|package)$/.test(type) &&
        !/\.(png|jpe?g|gif|bmp|webp|svg|emf|wmf|tiff?|wdp|jfif)$/i.test(path)
      ) {
        continue;
      }
      try {
        const data = readZipEntry(buf, path, true);
        if (!data) {
          errors[id] = 'không tìm thấy ' + path;
          continue;
        }
        images[id] = await bytesToDataUrl(data);
      } catch (e) {
        errors[id] = (e instanceof Error ? e.message : 'lỗi') + ' (' + path.split('/').pop() + ')';
      }
    }
  } catch {
    // ignore missing rels
  }
  return { images, errors };
}

function loadStyleColors(buf: ArrayBuffer): Record<string, string> {
  const styleColors: Record<string, string> = {};
  try {
    const bytes = readZipEntry(buf, 'word/styles.xml', true);
    if (!bytes) return styleColors;
    const doc = new DOMParser().parseFromString(new TextDecoder('utf-8').decode(bytes), 'text/xml');
    Array.from(doc.getElementsByTagName('w:style')).forEach((st) => {
      const id = st.getAttribute('w:styleId');
      const rPr = st.getElementsByTagName('w:rPr')[0];
      const c = rPr && rPr.getElementsByTagName('w:color')[0];
      if (id && c) styleColors[id] = (c.getAttribute('w:val') || '').trim();
    });
  } catch {
    // ignore
  }
  return styleColors;
}

function isRedHex(v: string): boolean {
  const s = (v || '').trim();
  if (/^red$/i.test(s)) return true;
  if (!/^[0-9a-f]{6}$/i.test(s)) return false;
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  return r >= 160 && g <= 130 && b <= 130 && r - Math.max(g, b) >= 70;
}

function runIsRed(run: Element, styleColors: Record<string, string>): boolean {
  const rPr = run.getElementsByTagName('w:rPr')[0];
  if (rPr) {
    const c = rPr.getElementsByTagName('w:color')[0];
    if (c) return isRedHex(c.getAttribute('w:val') || '');
    const rs = rPr.getElementsByTagName('w:rStyle')[0];
    const rsVal = rs?.getAttribute('w:val');
    if (rsVal && styleColors[rsVal] !== undefined) return isRedHex(styleColors[rsVal]);
  }
  let n: Node | null = run.parentNode;
  while (n && n.nodeName !== 'w:p') n = n.parentNode;
  if (n && n instanceof Element) {
    const ps = n.getElementsByTagName('w:pStyle')[0];
    const psVal = ps?.getAttribute('w:val');
    if (psVal && styleColors[psVal] !== undefined) return isRedHex(styleColors[psVal]);
  }
  return false;
}

function markRed(t: string, red: boolean): string {
  return red && t.trim() ? '\u0001' + t + '\u0002' : t;
}

function extractNotes(raw: string): { text: string; notes: string[] } {
  const notes: string[] = [];
  let s = raw.replace(/([^)\s])\u0002(\s*)\u0001/g, '$1$2');
  s = s.replace(/(\(\s*)?\u0001([^\u0002]*)\u0002(\s*\))?/g, (_m, open, inner, close) => {
    const t = String(inner).trim();
    if (open || close || /^\(/.test(t) || /\)$/.test(t)) {
      const body = t.replace(/^\(\s*/, '').replace(/\s*\)$/, '').trim();
      if (body) notes.push(body);
      return ' ';
    }
    return String(inner);
  });
  s = s.replace(/[\u0001\u0002]/g, '');
  if (notes.length) s = s.replace(/[ \t]{2,}/g, ' ');
  return { text: s.trim(), notes };
}

function imgToken(node: Node, imgResult: ImageLoadResult): string {
  const nm = node.nodeName;
  if (nm !== 'w:drawing' && nm !== 'w:pict' && nm !== 'mc:AlternateContent' && nm !== 'w:object') {
    return '';
  }
  if (!(node instanceof Element)) return '';
  const NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const b = node.getElementsByTagName('a:blip')[0];
  const v = node.getElementsByTagName('v:imagedata')[0];
  let rid: string | null = null;
  if (b) {
    rid =
      b.getAttribute('r:embed') ||
      b.getAttributeNS(NS, 'embed') ||
      b.getAttribute('r:link') ||
      b.getAttributeNS(NS, 'link');
  } else if (v) {
    rid = v.getAttribute('r:id') || v.getAttributeNS(NS, 'id');
  }
  if (!rid) return nm === 'w:drawing' || nm === 'w:pict' ? ' [không tìm thấy hình trong khối này] ' : '';
  if (imgResult.images[rid]) return `[[IMG:${imgResult.images[rid]}]]`;
  return ` [hình không hiển thị được: ${imgResult.errors[rid] || 'không tìm thấy hình ' + rid}] `;
}

function isNextChoice(letter: string, choices: string[]): boolean {
  if (letter <= 'E') return true;
  if (!choices.length) return false;
  const prev = choices[choices.length - 1].trim().charAt(0).toUpperCase();
  return letter.charCodeAt(0) === prev.charCodeAt(0) + 1;
}

interface BlockLine {
  text: string;
  hl: boolean;
}

interface BlockGroup extends Array<BlockLine> {
  notes?: string[];
}

function parseBlockFormat(
  paragraphs: Element[],
  styleColors: Record<string, string>,
  imgResult: ImageLoadResult
): RawQuestion[] {
  const blocks: BlockGroup[] = [];
  let cur: BlockGroup = [];

  paragraphs.forEach((p) => {
    let text = '';
    let hl = false;
    Array.from(p.getElementsByTagName('w:r')).forEach((run) => {
      const h = run.getElementsByTagName('w:highlight')[0];
      const t = Array.from(run.getElementsByTagName('w:t'))
        .map((n) => n.textContent || '')
        .join('');
      if (h && h.getAttribute('w:val') === 'green' && t.trim()) hl = true;
      text += markRed(t, runIsRed(run, styleColors));
      Array.from(run.childNodes).forEach((n) => {
        text += imgToken(n, imgResult);
      });
    });
    const ex = extractNotes(text);
    text = ex.text;
    if (text) {
      cur.push({ text, hl });
      if (ex.notes.length) cur.notes = (cur.notes || []).concat(ex.notes);
    } else if (ex.notes.length) {
      const tgt = cur.length ? cur : blocks[blocks.length - 1];
      if (tgt) tgt.notes = (tgt.notes || []).concat(ex.notes);
    } else if (cur.length) {
      blocks.push(cur);
      cur = [];
    }
  });
  if (cur.length) blocks.push(cur);

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const result: RawQuestion[] = [];
  blocks.forEach((lines) => {
    if (lines.length < 3) return;
    const nAns = Math.min(4, lines.length - 1);
    const qLines = lines.slice(0, lines.length - nAns);
    const aLines = lines.slice(lines.length - nAns);
    let answer: string | null = null;
    const choices = aLines.map((l, i) => {
      let t = l.text;
      if (/^\*/.test(t)) {
        answer = letters[i];
        t = t.replace(/^\*\s*/, '');
      } else if (l.hl && !answer) {
        answer = letters[i];
      }
      return `${letters[i]}. ${t}`;
    });
    if (!answer) return;
    const qText = qLines
      .map((l) => l.text)
      .join('\n')
      .replace(/\[CR\]/g, '\n');
    result.push({
      text: `Câu ${result.length + 1}: ${qText}`,
      choices,
      answer,
      note: lines.notes ? lines.notes.join('\n') : '',
      part: '',
    });
  });

  return result;
}

export async function parseDocxFile(file: File): Promise<{ name: string; questions: RawQuestion[] }> {
  const arrayBuffer = await file.arrayBuffer();
  const imgResult = await loadDocImages(arrayBuffer);
  const styleColors = loadStyleColors(arrayBuffer);
  const docBytes = readZipEntry(arrayBuffer, 'word/document.xml');
  if (!docBytes) {
    throw new Error('Không tìm thấy nội dung văn bản trong file');
  }
  const xml = new TextDecoder('utf-8').decode(docBytes);
  const xmlDoc = new DOMParser().parseFromString(xml, 'text/xml');
  const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));

  let currentQuestion: {
    text: string;
    part: string;
    choices: string[];
    answer: string | null;
    note: string;
  } | null = null;
  let currentPart = '';
  const parsedQuestions: Array<{
    text: string;
    part: string;
    choices: string[];
    answer: string | null;
    note: string;
  }> = [];

  paragraphs.forEach((p) => {
    const lines: BlockLine[] = [{ text: '', hl: false }];
    Array.from(p.getElementsByTagName('w:r')).forEach((run) => {
      const red = runIsRed(run, styleColors);
      const highlight = run.getElementsByTagName('w:highlight')[0];
      const isGreen = !!(highlight && highlight.getAttribute('w:val') === 'green');
      Array.from(run.childNodes).forEach((node) => {
        if (node.nodeName === 'w:t') {
          const parts = (node.textContent || '').split(/\r?\n/);
          parts.forEach((part, i) => {
            if (i > 0) lines.push({ text: '', hl: false });
            const cur = lines[lines.length - 1];
            cur.text += markRed(part, red);
            if (isGreen && part.trim()) cur.hl = true;
          });
        } else if (node.nodeName === 'w:br') {
          lines.push({ text: '', hl: false });
        } else if (node.nodeName === 'w:tab') {
          lines[lines.length - 1].text += '\t';
        } else {
          const tk = imgToken(node, imgResult);
          if (tk) lines[lines.length - 1].text += tk;
        }
      });
    });

    lines.forEach((line) => {
      const ex = extractNotes(line.text);
      let paragraphText = ex.text;
      const attachNote = () => {
        if (ex.notes.length && currentQuestion) {
          currentQuestion.note =
            (currentQuestion.note ? currentQuestion.note + '\n' : '') + ex.notes.join('\n');
        }
      };
      if (!paragraphText) {
        attachNote();
        return;
      }
      const answerKeyFound = line.hl;

      let starKey: string | null = null;
      const starMatch = paragraphText.match(/^\*\s*([A-Za-z])\.\s*/);
      if (starMatch) {
        starKey = starMatch[1].toUpperCase();
        paragraphText = paragraphText.replace(/^\*\s*/, '');
      }

      if (/^PHẦN\s*\d+\s*[.:\-–]/i.test(paragraphText)) {
        currentPart = paragraphText.trim();
        return;
      }
      if (/^Phần\s*\d+\s*$/i.test(paragraphText)) {
        return;
      }

      if (/^Câu\s+\d+/i.test(paragraphText)) {
        if (currentQuestion) parsedQuestions.push(currentQuestion);
        currentQuestion = {
          text: paragraphText,
          part: currentPart,
          choices: [],
          answer: null,
          note: '',
        };
        attachNote();
        return;
      }

      if (!currentQuestion) return;
      attachNote();

      const choiceMatch = paragraphText.match(/^([A-Z])\.\s*(.*)$/);
      if (choiceMatch && isNextChoice(choiceMatch[1], currentQuestion.choices)) {
        if (choiceMatch[1] === 'A' && currentQuestion.choices.length > 0) {
          currentQuestion.text += '\n' + currentQuestion.choices.join('\n');
          currentQuestion.choices = [];
          currentQuestion.answer = null;
        }
        currentQuestion.choices.push(paragraphText);
        if (starKey) {
          currentQuestion.answer = starKey;
        } else if (answerKeyFound) {
          currentQuestion.answer = choiceMatch[1];
        }
        return;
      }

      if (currentQuestion.choices.length > 0) {
        const last = currentQuestion.choices.length - 1;
        currentQuestion.choices[last] += ' ' + paragraphText;
        if (answerKeyFound) {
          const key = currentQuestion.choices[last].trim().charAt(0).toUpperCase();
          if (/^[A-Z]$/.test(key)) {
            currentQuestion.answer = key;
          }
        }
      } else {
        currentQuestion.text += '\n' + paragraphText;
      }
    });
  });

  if (currentQuestion) parsedQuestions.push(currentQuestion);

  let finalQuestions: RawQuestion[] = parsedQuestions
    .filter((q) => q.choices.length >= 2)
    .map((q) => ({
      text: q.text,
      choices: q.choices,
      answer: q.answer || '',
      note: q.note,
      part: q.part,
    }));

  if (finalQuestions.length === 0) {
    finalQuestions = parseBlockFormat(paragraphs, styleColors, imgResult);
  }

  if (finalQuestions.length === 0) {
    throw new Error(
      "Không tìm thấy câu hỏi hợp lệ! File cần định dạng: 'Câu 1: ...' và các dòng đáp án bắt đầu bằng 'A.', 'B.', 'C.', 'D.'..."
    );
  }

  const name = file.name.replace(/\.docx$/i, '').replace(/[_]+/g, ' ').trim() || 'Đề mới';
  return { name, questions: finalQuestions };
}
