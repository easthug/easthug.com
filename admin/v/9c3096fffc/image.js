/* 올린 파일을 홈페이지용 JPG로 줄인다. 회전 정보 반영, sRGB, 원본보다 키우지 않음. */
const Img = (() => {
  const MAX = { poster: 800, photo: 1400 };
  const MIN = { poster: 600, photo: 1000 };
  async function decode(file) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {}
    const url = URL.createObjectURL(file);
    try {
      const im = new Image(); im.src = url; await im.decode();
      return im;
    } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  function why(file) {
    const n = (file.name || '').toLowerCase();
    if (/\.(heic|heif)$/.test(n) || /hei[cf]/.test(file.type))
      return '아이폰의 HEIC 사진은 이 브라우저에서 열 수 없습니다. 사진 앱에서 JPG로 내보내서 올려 주세요. 앞으로 찍는 사진은 아이폰 설정 > 카메라 > 포맷 > "높은 호환성"을 고르면 JPG로 저장됩니다.';
    if (/\.(psd|ai|pdf|tif|tiff|raw|cr2|cr3|nef|arw|dng)$/.test(n))
      return '이 파일 형식은 열 수 없습니다. 만든 프로그램에서 JPG나 PNG로 저장한 뒤 올려 주세요.';
    return '이 파일은 이미지로 열 수 없습니다. 파일이 손상됐거나 다른 종류일 수 있습니다. JPG나 PNG 파일을 올려 주세요.';
  }
  async function process(file, kind) {
    let src;
    try { src = await decode(file); } catch (e) { throw new Error(why(file)); }
    const sw = src.width || src.naturalWidth, sh = src.height || src.naturalHeight;
    if (!sw || !sh) throw new Error(why(file));
    const w = Math.min(sw, MAX[kind] || 1400), h = Math.max(1, Math.round(sh * w / sw));
    let cur = src, cw = sw, ch = sh;
    const draw = (from, W, H, last) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { colorSpace: 'srgb' });
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      if (last) { g.fillStyle = '#08080a'; g.fillRect(0, 0, W, H); }
      g.drawImage(from, 0, 0, W, H); return c;
    };
    while (cw > w * 2) { cw = Math.round(cw / 2); ch = Math.round(ch / 2); cur = draw(cur, cw, ch); }
    const canvas = draw(cur, w, h, true);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.86));
    if (!blob) throw new Error('이미지를 변환하지 못했습니다. 더 작은 파일로 다시 시도해 주세요.');
    const min = MIN[kind] || 1000;
    return {
      blob, url: canvas.toDataURL('image/jpeg', 0.86), w, h,
      warn: sw < min ? `이 자리에는 가로 ${min}px 이상을 권합니다. 지금 파일은 가로 ${sw}px이라 흐리게 보일 수 있습니다.` : ''
    };
  }
  return { process };
})();
