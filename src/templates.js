/**
 * Konfigurasi template kolase.
 * Semua koordinat dalam piksel asli (lebar, tinggi) template.
 * Ubah atau tambahkan template di sini.
 */
export const TEMPLATES = [
  {
    id: '2',
    label: 'Kolase 2',
    subtitle: 'Khusus Video',
    type: 'video',
    mediaCount: 2,
    image: '/templates/2_KOLASE.jpeg',
    width: 2448,
    height: 3264,
    titleBox: { x: 374, y: 746, w: 1700, h: 158 },
    boxes: [
      { x: 137, y: 967, w: 2159, h: 940 },
      { x: 137, y: 1992, w: 2159, h: 940 },
    ],
  },
  {
    id: '4',
    label: 'Kolase 4',
    subtitle: 'Foto',
    type: 'photo',
    mediaCount: 4,
    image: '/templates/4_KOLASE.jpeg',
    width: 2595,
    height: 3264,
    titleBox: { x: 397, y: 784, w: 1801, h: 167 },
    boxes: [
      { x: 48, y: 1067, w: 1202, h: 806 },
      { x: 1338, y: 1065, w: 1202, h: 806 },
      { x: 46, y: 2005, w: 1201, h: 805 },
      { x: 1333, y: 2005, w: 1202, h: 806 },
    ],
  },
  {
    id: '6',
    label: 'Kolase 6',
    subtitle: 'Foto',
    type: 'photo',
    mediaCount: 6,
    image: '/templates/6_KOLASE.jpeg',
    width: 1609,
    height: 2576,
    titleBox: { x: 303, y: 551, w: 1003, h: 93 },
    boxes: [
      { x: 50, y: 719, w: 711, h: 477 },
      { x: 839, y: 717, w: 711, h: 478 },
      { x: 49, y: 1255, w: 711, h: 478 },
      { x: 836, y: 1257, w: 711, h: 477 },
      { x: 50, y: 1800, w: 711, h: 477 },
      { x: 841, y: 1801, w: 711, h: 478 },
    ],
  },
];

export function getTemplate(id) {
  return TEMPLATES.find((t) => String(t.id) === String(id)) || null;
}
