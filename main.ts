// WORDLINK — entrypoint best-game-01 (make.fun).
//
// Tugas file ini cuma tiga langkah, tanpa logika game di dalamnya:
//   1. Siapkan direktori output: salin game/ dan screenshots/ dari sebelah
//      file ini ke sana.
//   2. Minta buildDossier dari vendor/makefun-game.ts untuk menulis
//      dossier.json dari isi output itu.
//   3. Kalau dossier ditolak, jelaskan SEMUA alasannya ke stderr dan
//      keluar dengan kode 1, supaya penyebabnya langsung kelihatan.
//
// Node 22, stdlib saja. Dijalankan sebagai `node main.ts` dari direktori
// entry ini; MAKEFUN_OUTPUT_DIR memilih tempat output (default /output).

import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// ------------------------------------------------------------------ batas

// Batas-batas ini sama dengan yang dipakai scorer (gate.json best-game-01).
// Mereka ditulis di sini dua kali: sekali untuk buildDossier, sekali untuk
// laporan penolakan di bawah, supaya laporan bisa memeriksa tiap batas
// sendiri dan menyebut semuanya, bukan cuma yang pertama gagal.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

const INDEX_HTML_MAX_BYTES = 1024 * 1024;

const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_HEAD = [0xff, 0xd8, 0xff];

// Nama file gambar yang diterima dossier: diawali huruf/angka/underscore,
// lalu huruf, angka, titik, underscore, atau strip, maksimal 128 karakter.
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

// ------------------------------------------------------------------ lokasi

// Direktori tempat file ini berada — game/ dan screenshots/ tinggal di sini.
const SELF_DIR = dirname(fileURLToPath(import.meta.url));

// Tujuan output: dari environment, atau /output kalau tidak disetel.
const OUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// ------------------------------------------------------------------ salin

function stageOutput(): void {
  mkdirSync(OUT_DIR, { recursive: true });

  const gameSrc = join(SELF_DIR, 'game');
  cpSync(gameSrc, join(OUT_DIR, 'game'), { recursive: true });

  const shotsOut = join(OUT_DIR, 'screenshots');
  mkdirSync(shotsOut, { recursive: true });

  const shotsSrc = join(SELF_DIR, 'screenshots');
  if (existsSync(shotsSrc)) {
    for (const name of readdirSync(shotsSrc)) {
      cpSync(join(shotsSrc, name), join(shotsOut, name), { recursive: true });
    }
  }
}

// ------------------------------------------------------------------ periksa

// Satu baris masalah yang ditemukan saat memeriksa isi output sendiri.
// Laporan penolakan mengumpulkan semua baris ini, jadi satu kali jalan
// sudah cukup untuk melihat seluruh yang salah, bukan satu per satu.
type Finding = string;

function headMatches(bytes: Buffer, head: readonly number[]): boolean {
  return bytes.length >= head.length && head.every((b, i) => bytes[i] === b);
}

function isImageBytes(bytes: Buffer): boolean {
  return headMatches(bytes, PNG_HEAD) || headMatches(bytes, JPEG_HEAD);
}

// Telusuri game/ secara rekursif dan catat setiap pelanggaran batas:
// direktori hilang, index.html hilang/bukan file/terlalu besar, entri
// terlalu banyak, byte total melewati batas, path terlalu panjang, dan
// entri yang bukan file biasa (symlink atau special file).
function checkGame(out: string): Finding[] {
  const found: Finding[] = [];
  const gameDir = join(out, 'game');

  let rootStat;
  try {
    rootStat = lstatSync(gameDir);
  } catch {
    found.push('game/: tidak ada — sebuah game adalah direktori file statis');
    return found;
  }
  if (!rootStat.isDirectory()) {
    found.push('game/: bukan direktori (sebuah game adalah direktori file statis)');
    return found;
  }

  let entries = 0;
  let bytesTotal = 0;
  let sawIndex = false;
  const walk = (dir: string, rel: string): void => {
    let names: string[];
    try {
      names = readdirSync(dir);
    } catch (err) {
      found.push(`game/${rel}: tidak bisa dibaca (${(err as Error).message})`);
      return;
    }
    for (const name of names) {
      const relPath = rel === '' ? name : `${rel}/${name}`;
      const full = join(dir, name);
      let st;
      try {
        st = lstatSync(full);
      } catch {
        found.push(`game/${relPath}: tidak bisa dibaca`);
        continue;
      }
      entries++;
      if (entries > CAPS.game_max_files) {
        found.push(
          `game/: memuat lebih dari ${CAPS.game_max_files} file dan direktori yang diizinkan (game_max_files)`,
        );
      }
      if (Buffer.byteLength(relPath, 'utf8') > CAPS.game_path_max_bytes) {
        found.push(
          `game/${relPath}: path sepanjang ${Buffer.byteLength(relPath, 'utf8')} byte, melewati batas ${CAPS.game_path_max_bytes} (game_path_max_bytes)`,
        );
      }
      if (st.isDirectory()) {
        if (relPath === 'index.html') {
          found.push('game/index.html: sebuah direktori, bukan halaman game');
        }
        walk(full, relPath);
      } else if (st.isFile()) {
        bytesTotal += st.size;
        if (bytesTotal > CAPS.game_max_bytes) {
          found.push(
            `game/: semua filenya berjumlah lebih dari ${CAPS.game_max_bytes} byte yang diizinkan (game_max_bytes)`,
          );
        }
        if (relPath === 'index.html') {
          sawIndex = true;
          if (st.size > INDEX_HTML_MAX_BYTES) {
            found.push(
              `game/index.html: ${st.size} byte, melewati batas ${INDEX_HTML_MAX_BYTES} byte untuk sebuah halaman`,
            );
          }
        }
      } else {
        found.push(
          `game/${relPath}: symlink atau special file (game/ hanya berisi file dan direktori biasa)`,
        );
      }
    }
  };
  walk(gameDir, '');
  if (!sawIndex) {
    found.push('game/index.html: tidak ada file itu — halaman game wajib ada di root game/');
  }
  return found;
}

// Periksa screenshots/: direktori hilang, kosong, berisi terlalu banyak
// file, file terlalu besar, nama tidak valid, atau isi yang bukan PNG
// maupun JPEG (dicek dari byte awal, bukan dari ekstensi).
function checkShots(out: string): Finding[] {
  const found: Finding[] = [];
  const shotsDir = join(out, 'screenshots');

  let rootStat;
  try {
    rootStat = lstatSync(shotsDir);
  } catch {
    found.push('screenshots/: tidak ada — dossier butuh setidaknya satu gambar');
    return found;
  }
  if (!rootStat.isDirectory()) {
    found.push('screenshots/: bukan direktori');
    return found;
  }

  let names: string[];
  try {
    names = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  } catch (err) {
    found.push(`screenshots/: tidak bisa dibaca (${(err as Error).message})`);
    return found;
  }
  if (names.length === 0) {
    found.push('screenshots/: kosong — dossier butuh setidaknya satu gambar');
    return found;
  }
  if (names.length > CAPS.screenshots.max) {
    found.push(
      `screenshots/: memuat ${names.length} file, melewati batas ${CAPS.screenshots.max} (screenshots.max)`,
    );
  }
  for (const name of names) {
    const full = join(shotsDir, name);
    let st;
    try {
      st = lstatSync(full);
    } catch {
      found.push(`screenshots/${name}: tidak bisa dibaca`);
      continue;
    }
    if (!st.isFile()) {
      found.push(`screenshots/${name}: bukan file biasa`);
      continue;
    }
    if (!SHOT_NAME.test(name)) {
      found.push(`screenshots/${name}: nama file tidak valid untuk dossier`);
    }
    if (st.size > CAPS.screenshots.max_bytes) {
      found.push(
        `screenshots/${name}: ${st.size} byte, melewati batas ${CAPS.screenshots.max_bytes} byte per gambar (screenshots.max_bytes)`,
      );
    }
    let bytes: Buffer;
    try {
      bytes = readFileSync(full);
    } catch {
      found.push(`screenshots/${name}: tidak bisa dibaca`);
      continue;
    }
    if (!isImageBytes(bytes)) {
      found.push(
        `screenshots/${name}: bukan PNG maupun JPEG (byte awal tidak cocok dengan magic PNG 89 50 4E 47 0D 0A 1A 0A atau JPEG FF D8 FF)`,
      );
    }
  }
  return found;
}

// ------------------------------------------------------------------ utama

function main(): void {
  stageOutput();

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(OUT_DIR, CAPS);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier berhenti di penolakan pertama; laporan di sini memeriksa
    // sendiri seluruh isi output supaya semua alasan tampil sekaligus.
    const problems = [...checkGame(OUT_DIR), ...checkShots(OUT_DIR)];
    const lines = [
      `Dossier ditolak: ${err.message}`,
      ...problems.map((p) => `  - ${p}`),
    ];
    process.stderr.write(`${lines.join('\n')}\n`);
    process.exitCode = 1;
    return;
  }

  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);
}

main();
