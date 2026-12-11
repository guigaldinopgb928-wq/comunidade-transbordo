import sharp from "sharp";

function luminance(rgb) {
  const linear = rgb.map((v) => v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

// Axe cannot resolve many gradient/photo backgrounds. Sample the rendered surface
// with text hidden, keeping the original layout, overlays and background images.
export async function auditRenderedContrast(page) {
  const freeze = await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter((img) => img.getBoundingClientRect().height).map((img) => img.decode().catch(() => {})));
  });
  const samples = [];
  try {
  for (const region of await page.locator('.site-shell > section:visible, .site-footer:visible').all()) {
  await region.scrollIntoViewIfNeeded();
  const texts = await region.evaluate((root) => {
    const bounds = root.getBoundingClientRect();
    const context = document.createElement("canvas").getContext("2d");
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const entries = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const el = node.parentElement;
      if (!node.textContent.trim() || !el || el.closest('svg, script, style, [hidden], [aria-hidden="true"], .site-header, .floating-whatsapp, .skip-link')) continue;
      const style = getComputedStyle(el);
      if (style.visibility !== "visible" || !el.getBoundingClientRect().height) continue;
      let opacity = 1;
      for (let parent = el; parent; parent = parent.parentElement) opacity *= Number(getComputedStyle(parent).opacity);
      if (!opacity) continue;
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = style.color;
      context.fillRect(0, 0, 1, 1);
      const rgba = [...context.getImageData(0, 0, 1, 1).data];
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()].filter((r) => r.width > 2 && r.height > 2 && r.x >= 0 && r.right <= innerWidth + 1)
        .map((r) => ({ x: r.x - bounds.x, y: r.y - bounds.y, w: r.width, h: r.height }));
      if (!rects.length) continue;
      const size = parseFloat(style.fontSize);
      entries.push({ text: node.textContent.trim(), section: el.closest("section")?.className || "footer", color: rgba, opacity,
        required: size >= 24 || (size >= 18.66 && parseInt(style.fontWeight, 10) >= 700) ? 3 : 4.5, rects });
    }
    return entries;
  });
  const mask = await page.addStyleTag({ content: ".site-shell, .site-shell * { -webkit-text-fill-color: transparent !important; text-shadow: none !important; } .site-header, .floating-whatsapp, .skip-link { visibility: hidden !important; }" });
  let pixels;
  try {
    const screenshot = await region.screenshot();
    pixels = await sharp(screenshot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  } finally {
    await mask.evaluate((el) => el.remove());
  }
  const { data, info } = pixels;
  samples.push(...texts.map(({ rects, ...entry }) => {
    let minimum = 21;
    for (const rect of rects) for (const fx of [0.1, 0.3, 0.5, 0.7, 0.9]) for (const fy of [0.3, 0.5, 0.7]) {
      const x = Math.min(info.width - 1, Math.max(0, Math.floor(rect.x + rect.w * fx)));
      const y = Math.min(info.height - 1, Math.max(0, Math.floor(rect.y + rect.h * fy)));
      const offset = (y * info.width + x) * info.channels;
      const bg = [...data.subarray(offset, offset + 3)];
      const alpha = entry.color[3] / 255 * entry.opacity;
      const fg = entry.color.slice(0, 3).map((v, i) => v * alpha + bg[i] * (1 - alpha));
      const a = luminance(fg), b = luminance(bg);
      minimum = Math.min(minimum, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
    }
    return { ...entry, ratio: Math.round(minimum * 100) / 100 };
  }));
  }
  } finally { await freeze.evaluate((el) => el.remove()); }
  return { checked: samples.length, failures: samples.filter((s) => s.ratio < s.required), samples };
}
