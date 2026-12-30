/**
 * Utilitas orientasi EXIF untuk foto dari HP.
 * Mengembalikan nomor orientasi EXIF (1-8) dari buffer JPEG.
 */

export function getOrientationFromBuffer(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  if (view.getUint8(0) !== 0xff || view.getUint8(1) !== 0xd8) return 1;

  let offset = 2;
  const length = view.byteLength;

  while (offset < length) {
    const marker = view.getUint16(offset);
    offset += 2;

    if (marker === 0xffe1) {
      // APP1 - EXIF
      if (offset + 2 > length) break;
      const segLen = view.getUint16(offset);
      offset += 2;
      if (offset + 4 > length) break;
      if (view.getUint32(offset) === 0x45786966) {
        // "Exif"
        offset += 6;
        const tiffStart = offset;
        const endian = view.getUint16(offset);
        const littleEndian = endian === 0x4949; // "II"
        offset += 2;
        const magic = view.getUint16(offset, !littleEndian);
        if (magic !== 0x002a) return 1;
        const ifdOffset =
          tiffStart + view.getUint32(tiffStart + 4, !littleEndian);
        const numEntries = view.getUint16(ifdOffset, !littleEndian);
        let entry = ifdOffset + 2;
        for (let i = 0; i < numEntries; i++) {
          if (entry + 10 > length) break;
          const tag = view.getUint16(entry, !littleEndian);
          if (tag === 0x0112) {
            // Orientation
            return view.getUint16(entry + 8, !littleEndian);
          }
          entry += 12;
        }
      }
      offset += segLen - 2;
    } else if (marker >= 0xffd0 && marker <= 0xffd9) {
      break;
    } else {
      if (offset + 2 > length) break;
      const segLen = view.getUint16(offset);
      offset += segLen;
    }
  }

  return 1;
}

/**
 * Terapkan transformasi orientasi EXIF pada konteks canvas.
 * Panggil sebelum ctx.drawImage(img, 0, 0).
 * Mengembalikan fungsi restore.
 */
export function applyOrientation(ctx, img, orientation) {
  const { width: w, height: h } = img;
  ctx.save();
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, w, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, w, h);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, h);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, h, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, h, w);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, w);
      break;
    default:
      break;
  }
  return () => ctx.restore();
}

/**
 * Siapkan gambar yang sudah diterapkan orientasi EXIF sebagai canvas baru.
 * Jika orientation === 1, kembalikan elemen asli.
 */
export function prepareOrientedImage(img, orientation) {
  if (!img || orientation === 1) return img;
  const { width: w, height: h } = img;
  let nw = w;
  let nh = h;
  if ([5, 6, 7, 8].includes(orientation)) {
    nw = h;
    nh = w;
  }
  const canvas = document.createElement('canvas');
  canvas.width = nw;
  canvas.height = nh;
  const ctx = canvas.getContext('2d');
  const restore = applyOrientation(ctx, img, orientation);
  ctx.drawImage(img, 0, 0);
  restore();
  return canvas;
}

/**
 * Baca File sebagai ArrayBuffer lalu buat Image. Mengembalikan { image, orientation }.
 */
export function loadImageWithExif(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const buffer = e.target.result;
      const orientation = getOrientationFromBuffer(buffer);
      const img = new Image();
      img.onload = () => resolve({ image: img, orientation });
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}
