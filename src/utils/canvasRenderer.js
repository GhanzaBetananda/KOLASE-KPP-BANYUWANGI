/**
 * Renderer kolase foto menggunakan HTML Canvas pada resolusi asli template.
 */
import { prepareOrientedImage } from './exif';

const FONT_FAMILY =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

/**
 * Muat gambar dari URL dan kembalikan Image.
 */
export function loadImageFromUrl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error(`Gagal memuat gambar: ${url}`));
    img.src = url;
  });
}

/**
 * Susun teks agar muat dalam kotak, maksimal maxLines baris,
 * perkecil ukuran font jika terlalu panjang.
 */
export function fitTextToBox(
  ctx,
  text,
  boxW,
  boxH,
  { maxFontSize = 130, minFontSize = 24, maxLines = 2 } = {}
) {
  let fontSize = maxFontSize;
  let lines = [text || ''];

  while (fontSize > minFontSize) {
    ctx.font = `bold ${fontSize}px ${FONT_FAMILY}`;
    const words = String(text || '').split(/\s+/);
    lines = [];
    let line = '';
    for (const word of words) {
      const trial = (line + ' ' + word).trim();
      if (line === '' || ctx.measureText(trial).width <= boxW) {
        line = trial;
      } else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);

    const fitsWidth = lines.every((l) => ctx.measureText(l).width <= boxW);
    if (lines.length <= maxLines && fitsWidth) break;
    fontSize -= 4;
  }

  return { fontSize, lines };
}

/**
 * Gambar satu media ke dalam box dengan mode cover atau contain.
 *
 * Cover (default): crop dari TENGAH foto agar proporsi tetap, tidak gepeng,
 * tidak melar, tidak ada ruang kosong, dan tidak keluar kotak. Foto lebih kecil
 * diperbesar sampai kotak terisi penuh.
 *
 * Rumus canvas:
 *   skala     = max(lebarKotak/lebarFoto, tinggiKotak/tinggiFoto) * zoom
 *   sumberW   = lebarKotak / skala
 *   sumberH   = tinggiKotak / skala
 *   sumberX   = (lebarFoto - sumberW) / 2 + geser
 *   sumberY   = (tinggiFoto - sumberH) / 2 + geser
 *   drawImage(foto, sumberX, sumberY, sumberW, sumberH,
 *             xKotak, yKotak, lebarKotak, tinggiKotak)
 *
 * item: { fit, scale(zoom>=1), offsetX, offsetY (-1..1) }
 */
export function drawMediaCover(ctx, img, box, item) {
  const fit = item.fit || 'cover';
  const zoom = Math.max(item.scale || 1, 1);
  const ox = item.offsetX || 0;
  const oy = item.offsetY || 0;

  const iw = img.videoWidth || img.naturalWidth || img.width || 1;
  const ih = img.videoHeight || img.naturalHeight || img.height || 1;

  if (fit === 'contain') {
    const s = Math.min(box.w / iw, box.h / ih);
    const drawW = iw * s;
    const drawH = ih * s;
    let dx = box.x + (box.w - drawW) / 2;
    let dy = box.y + (box.h - drawH) / 2;
    const maxOx = Math.max(0, box.w - drawW) / 2;
    const maxOy = Math.max(0, box.h - drawH) / 2;
    dx += Math.max(-maxOx, Math.min(maxOx, ox * maxOx));
    dy += Math.max(-maxOy, Math.min(maxOy, oy * maxOy));
    ctx.drawImage(img, 0, 0, iw, ih, dx, dy, drawW, drawH);
    return;
  }

  // Cover: crop tengah, tanpa ruang kosong, tanpa distorsi
  const coverScale = Math.max(box.w / iw, box.h / ih);
  const effectiveScale = coverScale * zoom;
  let sourceW = Math.max(1, box.w / effectiveScale);
  let sourceH = Math.max(1, box.h / effectiveScale);
  sourceW = Math.min(sourceW, iw);
  sourceH = Math.min(sourceH, ih);
  const sourceX = Math.round(((ox + 1) / 2) * (iw - sourceW));
  const sourceY = Math.round(((oy + 1) / 2) * (ih - sourceH));
  ctx.drawImage(
    img,
    sourceX,
    sourceY,
    sourceW,
    sourceH,
    box.x,
    box.y,
    box.w,
    box.h
  );
}

/**
 * Gambar judul dan tanggal di tengah kotak judul (tebal, hitam, rata tengah).
 *
 * Aturan:
 *   - Judul tanpa batas karakter, dapat turun baris (word wrap).
 *   - Kata tidak dipotong, kecuali satu kata lebih lebar dari kotak.
 *   - Jumlah baris tidak dibatasi, tetapi seluruh judul + tanggal wajib muat
 *     di dalam kotak putih.
 *   - Tanggal selalu di bawah baris terakhir judul, semuanya rata tengah.
 *   - Ukuran tanggal = 65% dari ukuran judul. Jika judul mengecil, tanggal
 *     ikut mengecil dengan perbandingan yang sama.
 *   - ctx.textAlign = "center", ctx.textBaseline = "middle".
 *   - Posisi X = x + lebar/2. Blok teks tengah vertikal di kotak.
 *
 * Harus dipanggil setelah document.fonts.ready.
 */
export function drawTitleAndDate(ctx, title, dateStr, titleBox) {
  const hasTitle = !!String(title || '').trim();
  const hasDate = !!String(dateStr || '').trim();
  if (!hasTitle && !hasDate) return;

  const paddingX = 0.07; // 7% kiri-kanan
  const paddingY = 0.08; // 8% atas-bawah
  const innerW = titleBox.w * (1 - paddingX * 2);
  const innerH = titleBox.h * (1 - paddingY * 2);

  const centerX = titleBox.x + titleBox.w / 2;
  const centerY = titleBox.y + titleBox.h / 2;

  const baseTitleSize = titleBox.h * 0.42;
  const DATE_RATIO = 0.9; // tanggal = 90% dari judul
  const LINE_HEIGHT = 1.15;

  const FONT_FAMILY =
    'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  /**
   * Pecah teks menjadi beberapa baris berdasarkan lebar maksimal.
   * Kata tidak dipotong, kecuali satu kata lebih lebar dari maxWidth.
   */
  function wrapText(text, fontSize, maxWidth) {
    ctx.font = `bold ${fontSize}px ${FONT_FAMILY}`;
    const words = String(text).split(/\s+/);
    const lines = [];
    let current = '';

    for (const word of words) {
      const trial = current ? current + ' ' + word : word;
      const w = ctx.measureText(trial).width;

      if (w <= maxWidth || !current) {
        current = trial;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  /**
   * Cari ukuran judul yang membuat seluruh blok (judul + tanggal) muat
   * di dalam innerW x innerH.
   */
  let titleSize = baseTitleSize;
  let titleLines = [];
  let dateSize = titleSize * DATE_RATIO;

  while (titleSize > 0.5) {
    titleLines = wrapText(title, titleSize, innerW);
    dateSize = titleSize * DATE_RATIO;

    // Periksa lebar setiap baris judul
    const maxLineW = Math.max(
      ...titleLines.map((l) => ctx.measureText(l).width),
      0
    );
    // Periksa lebar tanggal
    const dateW = hasDate
      ? ctx.measureText(dateStr).width
      : 0;
    const maxTextW = Math.max(maxLineW, dateW);

    // Tinggi total: baris judul + tanggal
    const titleBlockH = titleLines.length * titleSize * LINE_HEIGHT;
    const dateBlockH = hasDate ? dateSize * LINE_HEIGHT : 0;
    const totalH = titleBlockH + dateBlockH;

    if (maxTextW <= innerW && totalH <= innerH) {
      break;
    }

    titleSize -= 0.5;
  }

  // Jika masih belum muat (innerW sangat kecil), paksa ukuran minimum
  if (titleSize <= 0.5) {
    titleSize = 0.5;
    dateSize = titleSize * DATE_RATIO;
    titleLines = wrapText(title, titleSize, innerW);
  }

  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Tinggi seluruh blok teks
  const titleBlockH = titleLines.length * titleSize * LINE_HEIGHT;
  const dateBlockH = hasDate ? dateSize * LINE_HEIGHT : 0;
  const totalH = titleBlockH + dateBlockH;

  // Mulai dari tengah kotak, naik setengah total tinggi
  let currentY = centerY - totalH / 2;

  // Gambar setiap baris judul
  ctx.font = `bold ${titleSize}px ${FONT_FAMILY}`;
  for (let i = 0; i < titleLines.length; i++) {
    const lineY = currentY + titleSize * LINE_HEIGHT / 2;
    ctx.fillText(titleLines[i], centerX, lineY);
    currentY += titleSize * LINE_HEIGHT;
  }

  // Gambar tanggal di bawah baris terakhir judul
  if (hasDate) {
    ctx.font = `bold ${dateSize}px ${FONT_FAMILY}`;
    const dateY = currentY + dateSize * LINE_HEIGHT / 2;
    ctx.fillText(dateStr, centerX, dateY);
  }
}

/**
 * Wrapper async yang menunggu document.fonts.ready sebelum menggambar.
 */
export async function drawTitleAndDateReady(
  ctx,
  title,
  dateStr,
  titleBox
) {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  drawTitleAndDate(ctx, title, dateStr, titleBox);
}

/**
 * Render seluruh kolase foto ke data URL.
 */
export async function renderPhotoCollage({
  template,
  items, // [{ image, orientation, fit, scale, offsetX, offsetY }]
  title,
  date,
  width,
  height,
  format = 'jpg',
  jpgQuality = 0.92,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Latar template apa adanya
  const bg = await loadImageFromUrl(template.image);
  ctx.drawImage(bg, 0, 0, width, height);

  // Judul dan tanggal (tunggu font siap agar teks terrender dengan benar)
  await drawTitleAndDateReady(ctx, title, date, template.titleBox);

  // Setiap media dalam kotaknya (jangan prepareOrientedImage karena
  // browser modern sudah memutar EXIF otomatis, jangan diputar dua kali)
  template.boxes.forEach((box, i) => {
    const item = items[i];
    if (!item || !item.image) return;
    drawMediaCover(ctx, item.image, box, item);
  });

  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const quality = format === 'png' ? undefined : jpgQuality;
  return canvas.toDataURL(mime, quality);
}
