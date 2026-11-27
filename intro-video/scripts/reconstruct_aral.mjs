// 重建约 1990 年的咸海湖岸 → scripts/data/aral_1990.geojson
// node scripts/reconstruct_aral.mjs <ETOPO1 json>
//
// 为什么要重建：Natural Earth 的咸海是今天的轮廓（约 6,600 km²），历史数据是 1950 年代末（约 67,500 km²），
// 都不是 1991 年。俄文维基「Аральское море」的历年数据表：1990 年水位 38.24 m，面积 36,800 km²。
// 做法：在 NOAA ETOPO1（公有领域，1 角分）地形上取等高线。ETOPO1 把今天的大咸海水面记为 29 m、小咸海记为 39 m，
// 干涸湖床是实测地形。高程基准和分辨率与当年的水位记录不完全一致，所以大咸海的等高线高度不直接取 38.24 m，
// 而是二分求出一个高度，使「大咸海 + 小咸海」的面积等于 1990 年的 36,800 km²；小咸海取它在 ETOPO1 里的水面（39 m）。
// 下载：https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.json?altitude[(43.0):1:(47.5)][(57.5):1:(62.5)]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contours } from 'd3-contour';
import { geoArea } from 'd3-geo';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = process.argv[2] || path.join(here, '../../_dl/etopo/aral_etopo1.json');
const TARGET = 36800; // km²，1990 年
const NORTH_LEVEL = 39; // 小咸海在 ETOPO1 里的水面高度
const SPLIT_LAT = 46.15; // 大、小咸海之间（别尔格海峡一带）

const rows = JSON.parse(fs.readFileSync(src)).table.rows;
const lats = [...new Set(rows.map((r) => r[0]))].sort((a, b) => a - b);
const lons = [...new Set(rows.map((r) => r[1]))].sort((a, b) => a - b);
const W = lons.length, H = lats.length, dl = lons[1] - lons[0];
const z = new Float64Array(W * H);
const li = new Map(lats.map((v, i) => [v, i])), lo = new Map(lons.map((v, i) => [v, i]));
for (const [la, ln, v] of rows) z[(H - 1 - li.get(la)) * W + lo.get(ln)] = v; // 第 0 行在最北
const latOf = (y) => lats[H - 1] - y * dl;
const lonOf = (x) => lons[0] + x * dl;
const inBasin = (lat, lon) => lat > 43.3 && lat < 47.2 && lon > 58.0 && lon < 62.2;

// 把“水深”做成一个场：值 = 水位 - 高程（>0 为水），盆地外设为 -999
const field = (southLevel) => {
  const f = new Float64Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const lat = latOf(y), lon = lonOf(x);
      if (!inBasin(lat, lon)) { f[y * W + x] = -999; continue; }
      const level = lat > SPLIT_LAT ? NORTH_LEVEL + 0.5 : southLevel;
      f[y * W + x] = level - z[y * W + x];
    }
  return f;
};
// d3-contour 的坐标：格点 (x, y) 位于像素 [x, x+1] 的中心 → 经纬度要减去半格
const toGeo = ([px, py]) => [+(lonOf(px - 0.5)).toFixed(4), +(latOf(py - 0.5)).toFixed(4)];
const R2 = 6371.0088 ** 2;
const polysAt = (southLevel) => {
  const mp = contours().size([W, H]).thresholds([0])(field(southLevel))[0];
  const polys = mp.coordinates.map((poly) => poly.map((ring) => ring.map(toGeo)));
  // 每个多边形的面积（d3-geo 要求外环顺时针，contour 的环方向相反，面积 > 半球时取补）
  const area = (poly) => {
    const a = geoArea({ type: 'Polygon', coordinates: poly });
    return Math.min(a, 4 * Math.PI - a) * R2;
  };
  return polys.map((p) => ({ p, a: area(p) })).filter((x) => x.a > 300); // 去掉零星洼地
};
const total = (lv) => polysAt(lv).reduce((s, x) => s + x.a, 0);

let lo2 = 30, hi2 = 42;
for (let i = 0; i < 40; i++) {
  const mid = (lo2 + hi2) / 2;
  if (total(mid) < TARGET) lo2 = mid; else hi2 = mid;
}
const level = (lo2 + hi2) / 2;
const polys = polysAt(level);
console.log('大咸海等高线 %s m（ETOPO1 基准），多边形 %d 个，面积 %s km²', level.toFixed(2), polys.length, Math.round(total(level)));
for (const x of polys) console.log('  part', Math.round(x.a), 'km²');

// 输出成普通的经纬度环（不依赖球面环向），由 build-map.mjs 逐点投影
const out = {
  type: 'Feature',
  properties: {
    name: 'Aral Sea (c. 1990, reconstructed)',
    note: `ETOPO1 contour; south level ${level.toFixed(2)} m, north ${NORTH_LEVEL} m; area calibrated to ${TARGET} km² (1990, ru.wikipedia «Аральское море»)`,
  },
  geometry: { type: 'MultiPolygon', coordinates: polys.map((x) => x.p) },
};
fs.mkdirSync(path.join(here, 'data'), { recursive: true });
fs.writeFileSync(path.join(here, 'data/aral_1990.geojson'), JSON.stringify(out));
