// Hook PreToolUse: menolak edit di src/ yang memakai jaringan atau storage browser.
// Pengecualian per baris: tambahkan komentar "privasi-ok" beserta alasannya.
import { readFileSync } from 'node:fs';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const ti = input.tool_input ?? {};
const filePath = String(ti.file_path ?? '').replace(/\\/g, '/');

// Hanya periksa kode sumber aplikasi
if (!/\/src\//.test(filePath) || !/\.(ts|tsx|js|jsx|mjs|html)$/.test(filePath)) process.exit(0);

const teks = [
  ti.content,
  ti.new_string,
  ...(Array.isArray(ti.edits) ? ti.edits.map((e) => e.new_string) : []),
]
  .filter(Boolean)
  .join('\n');

const aturan = [
  [/\bfetch\s*\(/, 'fetch()'],
  [/\bXMLHttpRequest\b/, 'XMLHttpRequest'],
  [/\bWebSocket\b/, 'WebSocket'],
  [/\bEventSource\b/, 'EventSource'],
  [/\bsendBeacon\b/, 'navigator.sendBeacon'],
  [/\blocalStorage\b/, 'localStorage'],
  [/\bsessionStorage\b/, 'sessionStorage'],
  [/\bindexedDB\b/, 'indexedDB'],
  [/document\.cookie/, 'document.cookie'],
  [/https?:\/\/(?!www\.w3\.org\/)/, 'URL http(s) eksternal'],
];

const pelanggaran = [];
teks.split('\n').forEach((baris, i) => {
  if (baris.includes('privasi-ok')) return;
  for (const [pola, nama] of aturan) {
    if (pola.test(baris)) pelanggaran.push(`  baris ${i + 1}: ${nama} → ${baris.trim().slice(0, 100)}`);
  }
});

if (pelanggaran.length) {
  console.error(
    `Ditolak hook privasi (${filePath}). Aplikasi ini 100% offline tanpa storage:\n` +
      pelanggaran.join('\n') +
      `\nLihat aturan privasi di CLAUDE.md. Jika memang perlu, tambahkan komentar "privasi-ok" + alasan di baris itu.`
  );
  process.exit(2);
}
process.exit(0);
