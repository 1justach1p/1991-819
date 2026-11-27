import React, { useMemo } from 'react';
import { AbsoluteFill } from 'remotion';

// 临时：显示无头 Chrome 实际使用的 WebGL 渲染器，用来确认是否走了显卡
export const GpuProbe: React.FC = () => {
  const info = useMemo(() => {
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      if (!gl) return 'no webgl';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? `${gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)} | ${gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)}` : String(gl.getParameter(gl.RENDERER));
    } catch (e) {
      return 'error ' + String(e);
    }
  }, []);
  return <AbsoluteFill style={{ background: '#fff', color: '#000', fontSize: 28, padding: 40, fontFamily: 'Courier New' }}>{info}</AbsoluteFill>;
};
