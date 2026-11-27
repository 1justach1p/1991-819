// 预先投影苏联版图，生成 src/data/map.json（SVG path 字符串 + 关键地点坐标）。
// node scripts/build-map.mjs
//
// 数据：world-atlas（Natural Earth，公有领域）。
// Natural Earth 的默认视图把克里米亚画在俄罗斯境内；1991 年它属于乌克兰苏维埃社会主义共和国，
// 这里把那块多边形移回乌克兰。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as topo from 'topojson-client';
import { geoConicConformal, geoPath, geoContains, geoCentroid } from 'd3-geo';
import { contours } from 'd3-contour';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const load = (f) => JSON.parse(fs.readFileSync(path.join(root, 'node_modules/world-atlas', f)));

const W = 1920, H = 1080;
const w50 = load('countries-50m.json');
const w110 = load('countries-110m.json');
const c50 = topo.feature(w50, w50.objects.countries).features;
const c110 = topo.feature(w110, w110.objects.countries).features;

// 加盟共和国：ISO 数字代码 → [id, 中文名, 宣布独立日期（1991年8月以后；更早的标注年份）]
const REP = {
  '643': ['ru', '俄罗斯', null],
  '804': ['ua', '乌克兰', '8.24'],
  '112': ['by', '白俄罗斯', '8.25'],
  '498': ['md', '摩尔多瓦', '8.27'],
  '440': ['lt', '立陶宛', '1990.3.11'],
  '428': ['lv', '拉脱维亚', '8.21'],
  '233': ['ee', '爱沙尼亚', '8.20'],
  '268': ['ge', '格鲁吉亚', '1991.4.9'],
  '051': ['am', '亚美尼亚', '9.23'],
  '031': ['az', '阿塞拜疆', '8.30'],
  '398': ['kz', '哈萨克斯坦', '12.16'],
  '860': ['uz', '乌兹别克斯坦', '8.31'],
  '795': ['tm', '土库曼斯坦', '10.27'],
  '417': ['kg', '吉尔吉斯斯坦', '8.31'],
  '762': ['tj', '塔吉克斯坦', '9.9'],
};

const feats = Object.fromEntries(c50.filter((f) => REP[f.id]).map((f) => [f.id, JSON.parse(JSON.stringify(f))]));

// 把克里米亚从俄罗斯的 MultiPolygon 里挪到乌克兰
const CRIMEA = [34.1, 44.95];
const ru = feats['643'], ua = feats['804'];
const idx = ru.geometry.coordinates.findIndex((poly) =>
  geoContains({ type: 'Feature', geometry: { type: 'Polygon', coordinates: poly } }, CRIMEA));
if (idx < 0) throw new Error('没有在俄罗斯的多边形里找到克里米亚');
const crimea = ru.geometry.coordinates.splice(idx, 1)[0];
if (ua.geometry.type === 'Polygon') ua.geometry = { type: 'MultiPolygon', coordinates: [ua.geometry.coordinates] };
ua.geometry.coordinates.push(crimea);
console.log('crimea moved to Ukraine, rings:', crimea.length);

// 投影：以苏联为中心的兰伯特等角圆锥（苏联地图常用），俄罗斯跨越180°经线的部分会被旋转处理
const ussr = { type: 'FeatureCollection', features: Object.values(feats) };
const proj = geoConicConformal().rotate([-90, 0]).parallels([45, 70]);
proj.fitExtent([[60, 150], [W - 60, H - 90]], ussr);
const gp = geoPath(proj).digits(1);
// 周边国家只保留画面附近的部分
const clipProj = geoConicConformal().rotate(proj.rotate()).parallels([45, 70]).scale(proj.scale()).translate(proj.translate()).clipExtent([[-300, -300], [W + 300, H + 300]]);
const gpClip = geoPath(clipProj).digits(0);

// 平面环直接逐点投影成 SVG 路径（湖泊、海湾这类小面，不需要球面环向）
const ringsPath = (polys) =>
  polys
    .map((poly) => poly.map((ring) => 'M' + ring.map((p) => proj(p).map((v) => v.toFixed(1)).join(',')).join('L') + 'Z').join(''))
    .join('');

// 卡拉博加兹戈尔湾：1980 年筑坝截断，1984 年完全干涸成盐漠，1992 年炸坝后才重新进水（俄文维基「Кара-Богаз-Гол」）。
// Natural Earth 按今天把它画成里海的一部分（国家多边形之间的空隙），1991 年应当是土库曼的陆地。
// 做法：在海湾范围内取「不属于任何国家」的格点，从湾内一点做连通填充（西界设在海峡以东，不会漏进里海），再描成多边形。
const karaBogazGol = () => {
  const lon0 = 52.98, lon1 = 55.0, lat0 = 40.45, lat1 = 42.2, st = 0.02;
  const nx = Math.round((lon1 - lon0) / st) + 1, ny = Math.round((lat1 - lat0) / st) + 1;
  const tm = feats['795'];
  const land = (lon, lat) => Object.values(feats).some((f) => geoContains(f, [lon, lat]));
  const water = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) water[j * nx + i] = land(lon0 + i * st, lat1 - j * st) ? 0 : 1;
  const seed = [Math.round((53.5 - lon0) / st), Math.round((lat1 - 41.3) / st)];
  const mask = new Float64Array(nx * ny);
  const stack = [seed];
  while (stack.length) {
    const [i, j] = stack.pop();
    if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
    const k = j * nx + i;
    if (!water[k] || mask[k]) continue;
    mask[k] = 1;
    stack.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  const mp = contours().size([nx, ny]).thresholds([0.5])(mask)[0];
  const polys = mp.coordinates.map((poly) => poly.map((ring) => ring.map(([x, y]) => [lon0 + (x - 0.5) * st, lat1 - (y - 0.5) * st])));
  const cells = mask.reduce((a, b) => a + b, 0);
  console.log('Kara-Bogaz-Gol filled as land, cells', cells, 'approx km²', Math.round(cells * (st * 111.32) * (st * 111.32 * Math.cos((41.3 * Math.PI) / 180))), tm ? '' : '(no tm)');
  return ringsPath(polys);
};
const kbg = karaBogazGol();

const republics = Object.entries(feats).map(([iso, f]) => {
  const [id, name, indep] = REP[iso];
  const c = proj(geoCentroid(f));
  return { id, name, indep, d: gp(f) + (id === 'tm' ? kbg : ''), cx: +c[0].toFixed(1), cy: +c[1].toFixed(1) };
});

// 周边国家：合并成一整块陆地，不画内部国界（Natural Earth 是今天的国界，1991 年还有捷克斯洛伐克、南斯拉夫等）
const others = w110.objects.countries.geometries.filter((g) => !REP[g.id]);
const neighbors = [gpClip(topo.merge(w110, others))].filter((d) => d && d.length > 0);

// 湖泊：Natural Earth 50m 的天然湖（筛选规则见 scripts/data/README.md），咸海用约 1990 年的重建轮廓
const lakesFc = JSON.parse(fs.readFileSync(path.join(here, 'data/lakes_ne50m.geojson')));
const aral = JSON.parse(fs.readFileSync(path.join(here, 'data/aral_1990.geojson')));
const lakes = [
  ...lakesFc.features.map((f) => ({ name: f.properties.name, d: ringsPath(f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) })),
  { name: 'Aral Sea (c. 1990)', d: ringsPath(aral.geometry.coordinates) },
];

const P = (lon, lat) => proj([lon, lat]).map((v) => +v.toFixed(1));
const places = {
  moscow: P(37.62, 55.75),
  foros: P(33.78, 44.39),
  kyiv: P(30.52, 50.45),
  minsk: P(27.56, 53.9),
  tallinn: P(24.75, 59.44),
  riga: P(24.1, 56.95),
  vilnius: P(25.28, 54.69),
  belbek: P(33.57, 44.69),
  vnukovo: P(37.29, 55.6),
};
// 人工放置的中文标签位置（有的共和国太小或形状奇特，质心不好看）
const out = { width: W, height: H, republics, neighbors, lakes, places };
fs.mkdirSync(path.join(root, 'src/data'), { recursive: true });
fs.writeFileSync(path.join(root, 'src/data/map.json'), JSON.stringify(out));
console.log('republics', republics.length, 'neighbors', neighbors.length, 'lakes', lakes.length, 'bytes', JSON.stringify(out).length);
console.log(places);
