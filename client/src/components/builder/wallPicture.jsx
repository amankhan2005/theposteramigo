import { renderToStaticMarkup } from 'react-dom/server';
import { isSplit } from '../../config/mockup';
import { boundsOf, BORDER_IN, ROOM, SPLIT_GAP_IN, spotSize } from '../../config/room';
import { imageUrl } from '../../utils/image';
import { mockupSrc } from '../room/MockupScene';
import RoomArt from '../room/RoomArt';
import { roomView } from '../room/RoomWall';
import { fillPicture } from './WallPreview';

const WIDTH = 1600;

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('blob:') && !src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/** Draw one picture into a box, cut to fill. crop is the part of a customer's photo (shares of the turned photo). */
function drawInto(ctx, img, { x, y, w, h }, crop, panel = 0, panels = 1) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (crop) {
    // Turn the photo first if it was turned, on a canvas of its own
    let source = img;
    if (crop.rotate) {
      const c = document.createElement('canvas');
      const turned = crop.rotate % 180 !== 0;
      c.width = turned ? img.naturalHeight : img.naturalWidth;
      c.height = turned ? img.naturalWidth : img.naturalHeight;
      const t = c.getContext('2d');
      t.translate(c.width / 2, c.height / 2);
      t.rotate((crop.rotate * Math.PI) / 180);
      t.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      source = c;
    }
    const W = source.width || source.naturalWidth;
    const H = source.height || source.naturalHeight;
    const strip = (crop.w * W) / panels;
    ctx.drawImage(source, crop.x * W + strip * panel, crop.y * H, strip, crop.h * H, x, y, w, h);
  } else {
    // A poster three panels wide is drawn once across all three, so each panel shows its own third
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max((w * panels) / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, x - w * panel - (dw - w * panels) / 2, y - (dh - h) / 2, dw, dh);
  }
  ctx.restore();
}

/** A finished (or half-finished) wall as a JPG, to share on Instagram. */
export async function saveWallPicture(wall, fills) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const sources = {};
  await Promise.all(Object.entries(fills).map(async ([n, fill]) => {
    const slot = wall.slots.find((s) => String(s.n) === n);
    if (!slot) return;
    const picture = fillPicture(fill, slot.size);
    sources[n] = { picture, img: await loadImage(picture.crop ? picture.src : imageUrl(picture.src, 800)) };
  }));

  if (wall.source === 'mockup') {
    const room = await loadImage(mockupSrc(wall.image, 1600));
    canvas.width = WIDTH;
    canvas.height = Math.round((WIDTH * wall.image.height) / wall.image.width);
    ctx.drawImage(room, 0, 0, canvas.width, canvas.height);
    for (const slot of wall.slots) {
      const s = sources[slot.n];
      if (!s) continue;
      const box = { x: (slot.x / 100) * canvas.width, y: (slot.y / 100) * canvas.height, w: (slot.w / 100) * canvas.width, h: (slot.h / 100) * canvas.height };
      const panels = isSplit(slot.size) ? 3 : 1;
      const gap = panels > 1 ? box.w * 0.02 : 0;
      const pw = (box.w - gap * (panels - 1)) / panels;
      ctx.fillStyle = '#fff';
      ctx.fillRect(box.x, box.y, box.w, box.h);
      for (let i = 0; i < panels; i++) drawInto(ctx, s.img, { x: box.x + i * (pw + gap), y: box.y, w: pw, h: box.h }, s.picture.crop, i, panels);
    }
  } else {
    const b = boundsOf(wall.slots);
    const view = roomView({ w: b.w, h: b.h }, 1.25);
    canvas.width = WIDTH;
    canvas.height = Math.round(WIDTH / 1.25);
    const k = canvas.width / view.w; // pixels per inch
    const svg = renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={canvas.width} height={canvas.height} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}><RoomArt /></svg>);
    const room = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    ctx.drawImage(room, 0, 0);
    const dx = -(b.left + b.right) / 2;
    const dy = -ROOM.aboveMonitorIn - b.bottom;
    for (const slot of wall.slots) {
      const size = spotSize(slot.size);
      const left = (slot.x + dx - size.w / 2 - view.x) * k;
      const top = (slot.y + dy - size.h / 2 - view.y) * k;
      const s = sources[slot.n];
      const pw = size.panel.w * k;
      for (let i = 0; i < size.panels; i++) {
        const x = left + i * (size.panel.w + SPLIT_GAP_IN) * k;
        if (!s) {
          ctx.setLineDash([6, 5]);
          ctx.strokeStyle = 'rgba(17,17,17,.5)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, top, pw, size.h * k);
          ctx.setLineDash([]);
          continue;
        }
        ctx.save();
        ctx.shadowColor = 'rgba(17,17,17,.28)';
        ctx.shadowBlur = 0.8 * k;
        ctx.shadowOffsetX = 0.15 * k;
        ctx.shadowOffsetY = 0.35 * k;
        ctx.fillStyle = '#fff';
        ctx.fillRect(x, top, pw, size.h * k);
        ctx.restore();
        const edge = BORDER_IN * k;
        drawInto(ctx, s.img, { x: x + edge, y: top + edge, w: pw - edge * 2, h: size.h * k - edge * 2 }, s.picture.crop, i, size.panels);
      }
    }
  }
  // Our name in the corner
  ctx.font = `700 ${Math.round(canvas.width / 60)}px Rubik, system-ui, sans-serif`;
  const mark = 'theposteramigo.shop';
  const mw = ctx.measureText(mark).width;
  const pad = canvas.width / 90;
  ctx.fillStyle = '#111';
  ctx.fillRect(canvas.width - mw - pad * 3, canvas.height - pad * 4.2, mw + pad * 2, pad * 2.8);
  ctx.fillStyle = '#fff';
  ctx.fillText(mark, canvas.width - mw - pad * 2, canvas.height - pad * 2.3);

  const blob = await new Promise((resolve, reject) => canvas.toBlob((b2) => (b2 ? resolve(b2) : reject(new Error('No picture'))), 'image/jpeg', 0.9));
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${wall.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-wall.jpg` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}
