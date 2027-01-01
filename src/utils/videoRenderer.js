/**
 * Renderer kolase video menggunakan ffmpeg.wasm (FFmpeg class, @ffmpeg/ffmpeg 0.12.x).
 * Output: MP4 (H.264/AAC), 1080 x 1440, 30 fps, durasi sesuai pilihan pengguna.
 * Setiap kotak: cover (proporsi tetap, berlebih dipotong), dengan dukungan
 * zoom (item.scale) dan geser posisi (item.offsetX/Y sebagai fraksi -1..1).
 *
 * Struktur videoInputs (baru, mendukung multiple clips per kotak):
 *   [
 *     { boxIndex, clipIndex, url, start, end, duration, videoWidth, videoHeight, offsetX, offsetY, scale },
 *     ...
 *   ]
 *
 * Filter chain per klip:
 *   1. Trim: trim=start_frame=X:end_frame=Y, setpts=PTS-STARTPTS
 *   2. Concat klip dalam kotak yang sama: concat=n=X:v=1:a=1
 *   3. Scale+crop ke ukuran kotak: scale=...,crop=w:h:cx:cy
 *   4. Overlay ke template di posisi kotak
 *
 * Perbaikan export:
 *   - writeFile/readFile synchronous (tidak perlu await)
 *   - load() pakai toBlobURL untuk core ESM
 *   - Tangani video tanpa suara (-an jika tidak ada audio stream)
 *   - Muat ffmpeg.wasm hanya saat render dipanggil
 */
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';

const OUT_W = 1080;
const OUT_H = 1440;
const DEFAULT_DURATION = 15;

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
  duration = DEFAULT_DURATION,
}) {
  const ffmpeg = new FFmpeg();

  ffmpeg.on('progress', ({ ratio }) => {
    if (onProgress) onProgress(ratio);
  });

  if (signal?.aborted) {
    ffmpeg.terminate();
    throw new Error('Dibatalkan');
  }

  // Muat ffmpeg.wasm hanya saat dibutuhkan, lewat toBlobURL untuk core ESM
  const coreURL = await toBlobURL(CORE_URL, 'text/javascript');
  const wasmURL = await toBlobURL(WASM_URL, 'application/wasm');

  await ffmpeg.load({ corePath: coreURL, wasmPath: wasmURL }, { signal });

  if (signal?.aborted) {
    ffmpeg.terminate();
    throw new Error('Dibatalkan');
  }

  const scale = OUT_W / template.width;

  // Tulis template ke MEMFS (synchronous)
  const templateResp = await fetch(templateUrl);
  const templateBuf = await templateResp.arrayBuffer();
  ffmpeg.writeFile('template.jpg', new Uint8Array(templateBuf));

  const buildArgs = ['-i', 'template.jpg'];
  const filterParts = [];

  // Kelompokkan klip per boxIndex
  const clipsByBox = {};
  videoInputs.forEach((item) => {
    if (!clipsByBox[item.boxIndex]) clipsByBox[item.boxIndex] = [];
    clipsByBox[item.boxIndex].push(item);
  });

  const boxIndices = Object.keys(clipsByBox).map(Number).sort((a, b) => a - b);

  // Input semua klip (setiap klip adalah input terpisah)
  const clipInputMap = {}; // "boxIdx:clipIdx" -> ffmpeg input index
  let ffInputIdx = 1; // input 0 = template

  for (const boxIdx of boxIndices) {
    const clips = clipsByBox[boxIdx];
    for (const [clipIdx, clip] of clips.entries()) {
      const name = `clip_${boxIdx}_${clipIdx}.mp4`;
      const resp = await fetch(clip.url);
      const buf = await resp.arrayBuffer();
      ffmpeg.writeFile(name, new Uint8Array(buf)); // synchronous

      buildArgs.push('-stream_loop', '-1');
      buildArgs.push('-i', name);

      clipInputMap[`${boxIdx}:${clipIdx}`] = ffInputIdx;
      ffInputIdx++;
    }
  }

  if (signal?.aborted) {
    ffmpeg.terminate();
    throw new Error('Dibatalkan');
  }

  // Filter: trim setiap klip, lalu concat per box, scale/crop, overlay
  const boxLabels = [];

  boxIndices.forEach((boxIdx) => {
    const box = template.boxes[boxIdx];
    if (!box) return;

    const clips = clipsByBox[boxIdx];
    const clipLabels = [];

    clips.forEach((clip, clipIdx) => {
      const ffIdx = clipInputMap[`${boxIdx}:${clipIdx}`];
      const label = `c${boxIdx}_${clipIdx}`;

      // Hitung frame start/end untuk trim
      const startFrame = Math.max(0, Math.floor((clip.start || 0) * 30));
      const endFrame = Math.max(
        startFrame + 1,
        Math.floor(((clip.end || clip.duration || 0) * 30))
      );

      // Trim klip
      filterParts.push(
        `[${ffIdx}:v]trim=start_frame=${startFrame}:end_frame=${endFrame},setpts=PTS-STARTPTS[${label}];`
      );
      clipLabels.push(`[${label}]`);
    });

    // Concat klip dalam kotak
    const concatLabel = `box${boxIdx}`;
    filterParts.push(
      `${clipLabels.join('')}concat=n=${clips.length}:v=1:a=1[${concatLabel}];`
    );

    // Hitung ukuran kotak di output 1080x1440
    const bx = Math.round(box.x * scale);
    const by = Math.round(box.y * scale);
    const bw = Math.max(1, Math.round(box.w * scale));
    const bh = Math.max(1, Math.round(box.h * scale));

    // Ambil ukuran video asli dari klip pertama (asumsi semua klip dalam box punya ukuran serupa)
    const firstClip = clips[0];
    const iw = firstClip?.videoWidth || bw;
    const ih = firstClip?.videoHeight || bh;

    // Zoom + cover
    const firstClipScale = Math.max(0.1, firstClip?.scale || 1);
    const coverScale = Math.max(bw / iw, bh / ih) * firstClipScale;
    const sw = Math.max(1, Math.round(iw * coverScale));
    const sh = Math.max(1, Math.round(ih * coverScale));
    const cx = Math.round(
      ((firstClip?.offsetX || 0) + 1) / 2 * Math.max(0, sw - bw)
    );
    const cy = Math.round(
      ((firstClip?.offsetY || 0) + 1) / 2 * Math.max(0, sh - bh)
    );

    // Scale + crop ke ukuran kotak
    const croppedLabel = `box${boxIdx}_cropped`;
    filterParts.push(
      `[${concatLabel}]scale=${sw}:${sh}:force_original_aspect_ratio=increase,crop=${bw}:${bh}:${cx}:${cy},setpts=PTS-STARTPTS[${croppedLabel}];`
    );
    boxLabels.push({ label: `[${croppedLabel}]`, bx, by });
  });

  if (signal?.aborted) {
    ffmpeg.terminate();
    throw new Error('Dibatalkan');
  }

  // Rantai overlay dimulai dari template (input 0)
  let overlayLabel = '[0:v]';
  boxLabels.forEach(({ label, bx, by }, idx) => {
    const outLabel =
      idx === boxLabels.length - 1 ? '[outv]' : `[o${idx}]`;
    filterParts.push(
      `${overlayLabel}${label}overlay=${bx}:${by}${outLabel};`
    );
    overlayLabel = outLabel;
  });

  const filterComplex = filterParts.join(' ');

  // Audio
  const hasAudio = audioOption !== 'none';
  let audioMapArgs = [];
  let audioFilter = '';

  if (hasAudio && videoInputs.length >= 1) {
    // Untuk multiple clips, ambil audio dari klip pertama yang punya audio
    // Input index untuk audio = ffmpeg input index dari klip pertama
    const firstInputIdx = clipInputMap[`${boxIndices[0]}:0`] || 1;

    if (audioOption === 'top') {
      audioMapArgs = ['-map', `${firstInputIdx}:a?`];
    } else if (audioOption === 'bottom') {
      // Ambil klip terakhir dari box terakhir
      const lastBoxIdx = boxIndices[boxIndices.length - 1];
      const lastClips = clipsByBox[lastBoxIdx];
      const lastClip = lastClips[lastClips.length - 1];
      const lastInputIdx = clipInputMap[`${lastBoxIdx}:${lastClips.length - 1}`];
      audioMapArgs = ['-map', `${lastInputIdx}:a?`];
    } else if (audioOption === 'mixed') {
      const mixInputs2 = boxIndices
        .flatMap((bi) =>
          clipsByBox[bi].map((_, ci) => `[${clipInputMap[`${bi}:${ci}`]}:a?]`)
        )
        .join('');
      audioFilter = `${mixInputs2}amix=inputs=${videoInputs.length}:duration=longest[a];`;
      audioMapArgs = ['-map', '[a]'];
    }
  }

  const fullFilter = audioFilter ? audioFilter + filterComplex : filterComplex;

  // Durasi total yang dipilih pengguna (detik), default 15
  const maxDur = Math.max(1, Math.min(30, duration || DEFAULT_DURATION));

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
    '-r',
    '30',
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

  await ffmpeg.exec(buildArgs, -1, { signal });

  if (signal?.aborted) {
    ffmpeg.terminate();
    throw new Error('Dibatalkan');
  }

  // readFile synchronous
  const data = ffmpeg.readFile('output.mp4');
  const blob = new Blob([data], { type: 'video/mp4' });
  const url = URL.createObjectURL(blob);

  ffmpeg.terminate();
  return { blob, url };
}
