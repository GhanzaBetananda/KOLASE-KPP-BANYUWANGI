/**
 * Renderer kolase video menggunakan ffmpeg.wasm (FFmpeg class, @ffmpeg/ffmpeg 0.12.x).
 * Output: MP4 (H.264/AAC), 1080 x 1440, durasi mengikuti video terpanjang.
 * Video yang lebih pendek diulang agar mengisi durasi penuh.
 * Setiap kotak: cover (proporsi tetap, berlebih dipotong), dengan dukungan
 * zoom (item.scale) dan geser posisi (item.offsetX/Y sebagai fraksi -1..1).
 */
import { FFmpeg } from '@ffmpeg/ffmpeg';

const OUT_W = 1080;
const OUT_H = 1440;

const CORE_URL =
  'https://unpkg.com/@ffmpeg/core@0.12.10/dist/ffmpeg-core.js';
const WASM_URL =
  'https://unpkg.com/@ffmpeg/core@0.12.10/dist/ffmpeg-core.wasm';

export async function renderVideoCollage({
  template,
  templateUrl,
  videoInputs,
  audioOption,
  onProgress,
  signal,
}) {
  const ffmpeg = new FFmpeg();

  ffmpeg.on('progress', ({ ratio }) => {
    if (onProgress) onProgress(ratio);
  });

  if (signal?.aborted) {
    ffmpeg.terminate();
    throw new Error('Dibatalkan');
  }

  await ffmpeg.load({ corePath: CORE_URL, wasmPath: WASM_URL }, { signal });

  if (signal?.aborted) {
    ffmpeg.terminate();
    throw new Error('Dibatalkan');
  }

  const scale = OUT_W / template.width;

  // Tulis template (yang sudah judulnya diburn) ke MEMFS
  const templateResp = await fetch(templateUrl);
  const templateBuf = await templateResp.arrayBuffer();
  ffmpeg.writeFile('template.jpg', new Uint8Array(templateBuf));

  const buildArgs = ['-i', 'template.jpg'];
  const filterParts = [];

  for (const [idx, item] of videoInputs.entries()) {
    const name = `input${idx}.mp4`;
    const resp = await fetch(item.url);
    const buf = await resp.arrayBuffer();
    ffmpeg.writeFile(name, new Uint8Array(buf));

    if (item.loop) {
      buildArgs.push('-stream_loop', '-1');
    }
    buildArgs.push('-i', name);

    const box = template.boxes[idx];
    if (!box) continue;
    const ffIdx = idx + 1; // input 0 = template
    const bx = Math.round(box.x * scale);
    const by = Math.round(box.y * scale);
    const bw = Math.max(1, Math.round(box.w * scale));
    const bh = Math.max(1, Math.round(box.h * scale));
    const label = `v${idx}`;

    // Ukuran asli video (dari elemen video saat dimuat metadata)
    const iw = item.videoWidth || bw;
    const ih = item.videoHeight || bh;

    // Zoom + cover: perbesar sampai menutupi kotak, lalu potong dengan offset
    const itemScale = Math.max(0.1, item.scale || 1);
    const coverScale = Math.max(bw / iw, bh / ih) * itemScale;
    const sw = Math.max(1, Math.round(iw * coverScale));
    const sh = Math.max(1, Math.round(ih * coverScale));
    const cx = Math.round(
      ((item.offsetX || 0) + 1) / 2 * Math.max(0, sw - bw)
    );
    const cy = Math.round(
      ((item.offsetY || 0) + 1) / 2 * Math.max(0, sh - bh)
    );

    filterParts.push(
      `[${ffIdx}:v]scale=${sw}:${sh}:force_original_aspect_ratio=increase,crop=${bw}:${bh}:${cx}:${cy},setpts=PTS-STARTPTS[${label}];`
    );
  }

  if (signal?.aborted) {
    ffmpeg.terminate();
    throw new Error('Dibatalkan');
  }

  // Rantai overlay dimulai dari template (input 0)
  let overlayLabel = '[0:v]';
  videoInputs.forEach((item, idx) => {
    const box = template.boxes[idx];
    if (!box) return;
    const bx = Math.round(box.x * scale);
    const by = Math.round(box.y * scale);
    const label = `v${idx}`;
    const outLabel =
      idx === videoInputs.length - 1 ? '[outv]' : `[o${idx}]`;
    filterParts.push(
      `${overlayLabel}[${label}]overlay=${bx}:${by}${outLabel};`
    );
    overlayLabel = outLabel;
  });

  const filterComplex = filterParts.join(' ');

  // Audio
  const hasAudio = audioOption !== 'none';
  let audioMapArgs = [];
  let audioFilter = '';

  if (hasAudio && videoInputs.length >= 1) {
    if (audioOption === 'top') {
      audioMapArgs = ['-map', '1:a?'];
    } else if (audioOption === 'bottom' && videoInputs.length >= 2) {
      audioMapArgs = ['-map', '2:a?'];
    } else if (audioOption === 'mixed') {
      const mixInputs = videoInputs
        .map((_, i) => `[${i + 1}:a?]`)
        .join('');
      audioFilter = `${mixInputs}amix=inputs=${videoInputs.length}:duration=longest[a];`;
      audioMapArgs = ['-map', '[a]'];
    }
  }

  const fullFilter = audioFilter ? audioFilter + filterComplex : filterComplex;

  const maxDur =
    Math.max(...videoInputs.map((it) => it.duration || 0)) || 5;

  if (fullFilter) {
    buildArgs.push('-filter_complex', fullFilter);
  } else {
    buildArgs.push('-map', '0:v');
  }

  if (hasAudio) {
    buildArgs.push(...audioMapArgs);
  } else {
    buildArgs.push('-an');
  }

  buildArgs.push(
    '-map',
    '[outv]',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    '-t',
    String(maxDur),
    'output.mp4'
  );

  if (signal?.aborted) {
    ffmpeg.terminate();
    throw new Error('Dibatalkan');
  }

  // -nostdin dan -y otomatis ditambahkan oleh @ffmpeg/ffmpeg
  await ffmpeg.exec(buildArgs, -1, { signal });

  if (signal?.aborted) {
    ffmpeg.terminate();
    throw new Error('Dibatalkan');
  }

  const data = ffmpeg.readFile('output.mp4');
  const blob = new Blob([data], { type: 'video/mp4' });
  const url = URL.createObjectURL(blob);

  ffmpeg.terminate();
  return { blob, url };
}
