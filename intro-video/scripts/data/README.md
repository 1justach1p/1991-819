# 地图数据（由 scripts/build-map.mjs 读取）

- `lakes_ne50m.geojson`：Natural Earth 1:50m 湖泊（公有领域，ne_50m_lakes）里的天然湖（featurecla 为 Lake 或 Alkaline Lake）、面积 ≥ 900 km²、在地图范围内的部分。
  排除：南、北咸海（今天的轮廓，改用下面的重建）、萨雷卡梅什湖（1991 年的范围查不到）、乌尔米耶湖（1995 年后大幅萎缩，现有轮廓的年份不明）。水库不画。
- `aral_1990.geojson`：约 1990 年的咸海湖岸，由 `scripts/reconstruct_aral.mjs` 用 NOAA ETOPO1 地形（公有领域）重建，
  面积按俄文维基「Аральское море」数据表的 1990 年数值（36,800 km²）校准。这是示意性的重建，不是当年的测绘图。
