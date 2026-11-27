/**
 * Note: When using the Node.JS APIs, the config file
 * doesn't apply. Instead, pass options directly to the APIs.
 *
 * All configuration options: https://remotion.dev/docs/config
 */

import { Config } from "@remotion/cli/config";

Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);

// 用显卡：Chrome 走 ANGLE（Windows 上是 D3D11）渲染画面，成片用 NVENC 编码。
// NVENC 不支持 CRF，所以用码率控制画质。没有 NVIDIA 显卡的机器会自动退回 libx264。
Config.setChromiumOpenGlRenderer("angle");
Config.setHardwareAcceleration("if-possible");
Config.setVideoBitrate("16M");
Config.setConcurrency(10);
