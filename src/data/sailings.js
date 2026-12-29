export const MAINLAND = 'rumah';

// Estimasi waktu tempuh (menit) dan biaya transportasi per orang (Rupiah)
const RAW_LEGS = [
  ['rumah', 'ujung-kulon', 240, 180000],
  ['rumah', 'bandung', 180, 140000],
  ['rumah', 'karimunjawa', 360, 320000],
  ['rumah', 'yogyakarta', 420, 350000],
  ['rumah', 'dieng', 450, 310000],
  ['rumah', 'banyuwangi', 600, 480000],
  ['rumah', 'bali-utara', 660, 560000],
  ['rumah', 'labuan-bajo', 180, 1450000],

  ['ujung-kulon', 'bandung', 270, 210000],
  ['ujung-kulon', 'karimunjawa', 480, 390000],
  ['ujung-kulon', 'yogyakarta', 510, 420000],
  ['ujung-kulon', 'dieng', 480, 370000],
  ['ujung-kulon', 'banyuwangi', 720, 590000],
  ['ujung-kulon', 'bali-utara', 780, 680000],
  ['ujung-kulon', 'labuan-bajo', 210, 1550000],

  ['bandung', 'karimunjawa', 360, 310000],
  ['bandung', 'yogyakarta', 390, 290000],
  ['bandung', 'dieng', 330, 260000],
  ['bandung', 'banyuwangi', 570, 460000],
  ['bandung', 'bali-utara', 630, 540000],
  ['bandung', 'labuan-bajo', 175, 1400000],

  ['karimunjawa', 'yogyakarta', 270, 240000],
  ['karimunjawa', 'dieng', 240, 220000],
  ['karimunjawa', 'banyuwangi', 390, 350000],
  ['karimunjawa', 'bali-utara', 450, 420000],
  ['karimunjawa', 'labuan-bajo', 200, 1500000],

  ['yogyakarta', 'dieng', 180, 145000],
  ['yogyakarta', 'banyuwangi', 360, 295000],
  ['yogyakarta', 'bali-utara', 420, 380000],
  ['yogyakarta', 'labuan-bajo', 135, 1250000],

  ['dieng', 'banyuwangi', 420, 330000],
  ['dieng', 'bali-utara', 480, 410000],
  ['dieng', 'labuan-bajo', 165, 1380000],

  ['banyuwangi', 'bali-utara', 150, 135000],
  ['banyuwangi', 'labuan-bajo', 120, 980000],

  ['bali-utara', 'labuan-bajo', 95, 890000],
];

export const SAILINGS = Object.fromEntries(
  RAW_LEGS.flatMap(([a, b, minutes, fare]) => [
    [`${a}::${b}`, { minutes, fare }],
    [`${b}::${a}`, { minutes, fare }],
  ])
);

export function getSailing(from, to) {
  return SAILINGS[`${from}::${to}`] || { minutes: 0, fare: 0 };
}

export function formatMinutes(totalMinutes) {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs === 0) return `${mins} mnt`;
  if (mins === 0) return `${hrs} jam`;
  return `${hrs} jam ${mins} mnt`;
}

export function formatRupiah(amount) {
  return `Rp ${Math.round(Number(amount) || 0).toLocaleString('id-ID')}`;
}
