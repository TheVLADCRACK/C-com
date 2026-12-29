// Lecture d'un tableau CSV ou Excel (.xlsx), sans dépendance. Première feuille seulement ; formules : leur dernière valeur.
import { inflateRawSync } from "node:zlib";

const MAX_ROWS = 2000, MAX_COLS = 40, MAX_XML = 30 * 1024 * 1024;

export function parseCsv(text: string): string[][] {
  const s = text.replace(/^\uFEFF/, ""), first = s.slice(0, s.search(/\r|\n|$/));
  const sep = [";", ",", "\t"].map((c) => [c, first.split(c).length] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  const endRow = () => { row.push(cell); cell = ""; if (row.some((c) => c.trim())) rows.push(row); row = []; };
  for (let i = 0; i < s.length && rows.length <= MAX_ROWS; i++) {
    const c = s[i]!;
    if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; endRow(); }
    else cell += c;
  }
  endRow();
  return rows;
}

/** Fichiers d'une archive ZIP, par son répertoire central. La taille décompressée est bornée : une archive piégée s'arrête là. */
function unzip(b: Buffer, want: (name: string) => boolean): Map<string, string> {
  const end = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error("archive illisible");
  const out = new Map<string, string>(); let at = b.readUInt32LE(end + 16), left = MAX_XML;
  for (let n = b.readUInt16LE(end + 10); n > 0; n--) {
    if (b.readUInt32LE(at) !== 0x02014b50) throw new Error("archive illisible");
    const method = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), len = b.readUInt16LE(at + 28), head = b.readUInt32LE(at + 42), name = b.toString("utf8", at + 46, at + 46 + len);
    if (want(name)) {
      const from = head + 30 + b.readUInt16LE(head + 26) + b.readUInt16LE(head + 28), data = b.subarray(from, from + size);
      const xml = method === 0 ? data : method === 8 ? inflateRawSync(data, { maxOutputLength: left }) : null;
      if (!xml || (left -= xml.length) <= 0) throw new Error("archive illisible");
      out.set(name, xml.toString("utf8"));
    }
    at += 46 + len + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  return out;
}
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (s: string) => s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (m, d?: string, h?: string, n?: string) => { const c = d ? Number(d) : h ? parseInt(h, 16) : 0; return n ? (ENT[n] ?? m) : c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ""; });
const texts = (xml: string) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*?(?:\/>|>([^<]*)<\/t>)/g)].map((m) => plain(m[1] ?? "")).join("");

export function parseXlsx(b: Buffer): string[][] {
  const files = unzip(b, (n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const sheet = [...files.keys()].filter((n) => n.includes("worksheets")).sort((x, y) => Number(/\d+/.exec(x)![0]) - Number(/\d+/.exec(y)![0]))[0];
  if (!sheet) throw new Error("aucune feuille");
  const shared = (files.get("xl/sharedStrings.xml") ?? "").split(/<si\b/).slice(1).map(texts), rows: string[][] = [];
  for (const r of files.get(sheet)!.split(/<row\b/).slice(1, MAX_ROWS + 2)) {
    const row: string[] = [];
    for (const c of r.split(/<c\b/).slice(1)) {
      const head = c.slice(0, c.indexOf(">")), col = [.../\br="([A-Z]{1,3})/.exec(head)?.[1] ?? ""].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1, i = col < 0 ? row.length : col;
      if (i >= MAX_COLS) continue;
      const v = /<v>([^<]*)<\/v>/.exec(c)?.[1] ?? "", type = /\bt="(\w+)"/.exec(head)?.[1];
      row[i] = type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? texts(c) : plain(v);
    }
    const full = Array.from(row, (x) => x ?? "");
    if (full.some((x) => x.trim())) rows.push(full);
  }
  return rows;
}

/** Le contenu décide, pas l'extension. */
export function readSheet(b: Buffer): string[][] {
  const rows = b.length > 4 && b.readUInt32LE(0) === 0x04034b50 ? parseXlsx(b) : parseCsv(b.toString("utf8"));
  if (rows.length > MAX_ROWS) throw new Error("trop de lignes");
  return rows;
}
