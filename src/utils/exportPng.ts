import type { FiveSReport, PhotoItem } from '../types/report';
import {
  formatCompactThaiDate,
  formatFileThaiDate,
  formatTemplateBuddhistDate,
  formatTimeStamp,
} from './dateUtils';
import { loadImageElement } from './imageUtils';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function drawPhotoInBox(
  ctx: CanvasRenderingContext2D,
  photo: PhotoItem | null,
  x: number,
  y: number,
  w: number,
  h: number,
  stampMeta: boolean,
  area: string,
  dateIso: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, w, h);

  if (photo) {
    try {
      const img = await loadImageElement(photo.dataUrl);
      const rad = (photo.rotation * Math.PI) / 180;
      const swap = photo.rotation === 90 || photo.rotation === 270;
      const effW = swap ? img.naturalHeight : img.naturalWidth;
      const effH = swap ? img.naturalWidth : img.naturalHeight;

      const scale =
        photo.fit === 'cover'
          ? Math.max(w / effW, h / effH)
          : Math.min(w / effW, h / effH);

      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;

      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(rad);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      if (stampMeta) {
        const parts = [
          formatCompactThaiDate(dateIso),
          formatTimeStamp(photo.capturedAt),
          area.trim(),
        ].filter(Boolean);

        if (parts.length > 0) {
          const text = parts.join(' · ');
          ctx.font = '500 20px "IBM Plex Sans Thai", "Sarabun", sans-serif';
          const metrics = ctx.measureText(text);
          const padX = 14;
          const padY = 8;
          const boxW = metrics.width + padX * 2;
          const boxH = 20 + padY * 2;
          const bx = x + w - boxW - 12;
          const by = y + h - boxH - 12;

          ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
          ctx.fillRect(bx, by, boxW, boxH);

          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, bx + padX, by + boxH / 2);
        }
      }
    } catch {
      // Leave clean white frame if image fails to load
    }
  }

  ctx.restore();

  // Crisp black outer frame border
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(x, y, w, h);
}

/**
 * Renders the 5S report slide at 1920x1080 (Full HD 16:9) directly on HTML5 Canvas
 * for pixel-exact, crisp Thai typography without DOM-screenshot CSS quirks.
 */
export async function renderReportToPngDataUrl(report: FiveSReport): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const W = 1920;
  const H = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('ไม่สามารถสร้างรูปภาพได้');

  // White background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const marginX = 106;
  const contentW = W - marginX * 2; // 1708

  // 1. Logo (Top Left)
  const logoX = marginX;
  const logoY = 56;
  const logoH = 94;
  if (report.customLogoUrl) {
    try {
      const logoImg = await loadImageElement(report.customLogoUrl);
      const maxLogoW = 260;
      const ratio = Math.min(maxLogoW / logoImg.naturalWidth, logoH / logoImg.naturalHeight);
      const lw = logoImg.naturalWidth * ratio;
      const lh = logoImg.naturalHeight * ratio;
      ctx.drawImage(logoImg, logoX, logoY + (logoH - lh) / 2, lw, lh);
    } catch {
      // Fallback to text badge below
    }
  } else {
    const badgeW = 176;
    const badgeH = 92;
    drawRoundedRect(ctx, logoX, logoY, badgeW, badgeH, 19);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#1E3264';
    ctx.lineWidth = 3.8;
    ctx.stroke();

    drawRoundedRect(ctx, logoX + 7, logoY + 7, badgeW - 14, badgeH - 14, 14);
    ctx.fillStyle = '#1E3264';
    ctx.fill();

    const text = report.logoText.trim() || 'PCG';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${text.length > 4 ? 32 : 46}px "IBM Plex Sans Thai", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, logoX + badgeW / 2, logoY + badgeH / 2 + 2);
  }

  // 2. Center Title: 5ส. (...สะอาด...)
  const pillar = report.pillar.trim() || 'สะอาด';
  ctx.fillStyle = '#000000';
  ctx.font = '700 62px "Sarabun", "IBM Plex Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`5ส. (...${pillar}...)`, W / 2, logoY + logoH / 2 + 2);

  // 3. Before & After Columns
  const colGap = 24;
  const colW = (contentW - colGap) / 2; // 842
  const headerY = 172;
  const headerH = 85;
  const boxY = headerY + headerH + 6;
  const boxH = 502;

  const col1X = marginX;
  const col2X = marginX + colW + colGap;

  // Navy Header Bars
  ctx.fillStyle = '#002060';
  ctx.fillRect(col1X, headerY, colW, headerH);
  ctx.fillRect(col2X, headerY, colW, headerH);

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 43px "Sarabun", "IBM Plex Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ก่อนปรับปรุง', col1X + colW / 2, headerY + headerH / 2 + 2);
  ctx.fillText('หลังปรับปรุง', col2X + colW / 2, headerY + headerH / 2 + 2);

  // Photo Boxes
  await drawPhotoInBox(
    ctx,
    report.beforePhoto,
    col1X,
    boxY,
    colW,
    boxH,
    report.stampPhotoMeta,
    report.area,
    report.dateIso
  );
  await drawPhotoInBox(
    ctx,
    report.afterPhoto,
    col2X,
    boxY,
    colW,
    boxH,
    report.stampPhotoMeta,
    report.area,
    report.dateIso
  );

  // 4. Bottom Details Box
  const infoY = boxY + boxH + 26;
  const infoH = 200;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(marginX, infoY, contentW, infoH);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(marginX, infoY, contentW, infoH);

  const lines = [
    `พื้นที่ : ...... ${report.area || ''}`,
    `ปรับปรุง : ... ${report.improvement || ''}`,
    `ประโยชน์ที่ได้รับ : ...${report.benefit || ''}`,
    `วันที่ดำเนินการ : ${formatTemplateBuddhistDate(report.dateIso)}`,
  ];

  ctx.fillStyle = '#000000';
  ctx.font = '500 32px "Sarabun", "IBM Plex Sans Thai", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lineStartX = marginX + 24;
  const lineStartY = infoY + 18;
  const lineStep = 44;

  lines.forEach((line, idx) => {
    ctx.fillText(line, lineStartX, lineStartY + idx * lineStep, contentW - 48);
  });

  // 5. Document Control Footer
  const footerY = infoY + infoH + 20;
  const footerText = `${report.docCode.trim() || 'F-5S-SDT-02 Rev.00'} วันที่บังคับใช้ ${
    report.effectiveDate.trim() || '20/07/2567'
  }`;
  ctx.fillStyle = '#000000';
  ctx.font = '500 27px "Sarabun", "IBM Plex Sans Thai", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(footerText, marginX, footerY);

  return canvas.toDataURL('image/png');
}

function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function buildPngFilename(report: FiveSReport, indexPrefix?: number): string {
  const safeArea = (report.area || 'พื้นที่5ส')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .slice(0, 32);
  const datePart = formatFileThaiDate(report.dateIso);
  if (typeof indexPrefix === 'number') {
    const seq = String(indexPrefix).padStart(2, '0');
    return `${seq}_รายงาน5ส_${safeArea}_${datePart}.png`;
  }
  return `รายงาน5ส_${safeArea}_${datePart}.png`;
}

export async function downloadReportPng(report: FiveSReport): Promise<void> {
  const dataUrl = await renderReportToPngDataUrl(report);
  triggerDataUrlDownload(dataUrl, buildPngFilename(report));
}

export async function downloadAllReportsPng(
  reports: FiveSReport[],
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  if (reports.length === 0) return;

  for (let i = 0; i < reports.length; i++) {
    onProgress?.(i + 1, reports.length);
    const dataUrl = await renderReportToPngDataUrl(reports[i]);
    const filename = buildPngFilename(
      reports[i],
      reports.length > 1 ? i + 1 : undefined
    );
    triggerDataUrlDownload(dataUrl, filename);
    if (i < reports.length - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 350));
    }
  }
}
