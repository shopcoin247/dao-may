// Ba mức đồ họa. Tự đoán theo máy lần đầu, tự hạ độ phân giải khi khung hình tụt.
export type Level = 'low' | 'mid' | 'high';
const PRESETS = {
  low: { ratio: 1, shadow: false, others: 8, particles: 0.45, clouds: 8, lod: true, pets: false },
  mid: { ratio: 1.5, shadow: false, others: 16, particles: 0.8, clouds: 16, lod: false, pets: true },
  high: { ratio: 2, shadow: true, others: 29, particles: 1, clouds: 26, lod: false, pets: true }
};
function guess(): Level { const n = navigator as Navigator & { deviceMemory?: number }, mem = n.deviceMemory ?? 4, cores = n.hardwareConcurrency ?? 4, touch = matchMedia('(pointer: coarse)').matches; if (!touch) return cores >= 8 ? 'high' : 'mid'; return mem <= 3 || cores <= 4 ? 'low' : mem >= 8 && cores >= 8 ? 'high' : 'mid'; }
const saved = localStorage.getItem('dm.quality') as Level | null, level: Level = saved && saved in PRESETS ? saved : guess();
export const quality = { level, ...PRESETS[level] };
export const setQuality = (l: Level) => { localStorage.setItem('dm.quality', l); location.reload(); };
