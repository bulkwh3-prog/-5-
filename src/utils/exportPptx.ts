import type PptxGenJSType from 'pptxgenjs';
import type { FiveSReport, PhotoItem } from '../types/report';
import { formatFileThaiDate, formatTemplateBuddhistDate } from './dateUtils';
import { getRotatedDataUrl } from './imageUtils';

/**
 * Computes object-contain or object-cover fitted placement inside a PPTX slide box (inches)
 */
async function addPhotoToSlide(
  slide: PptxGenJSType.Slide,
  photo: PhotoItem | null,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  // Draw white box with solid black border first
  slide.addShape('rect', {
    x: boxX,
    y: boxY,
    w: boxW,
    h: boxH,
    fill: { color: 'FFFFFF' },
    line: { color: '000000', pt: 1.5 },
  });

  if (!photo) return;

  try {
    const rotated = await getRotatedDataUrl(photo.dataUrl, photo.rotation);
    const pad = 0.03;
    const innerX = boxX + pad;
    const innerY = boxY + pad;
    const innerW = boxW - pad * 2;
    const innerH = boxH - pad * 2;

    if (photo.fit === 'cover') {
      slide.addImage({
        data: rotated.dataUrl,
        x: innerX,
        y: innerY,
        w: innerW,
        h: innerH,
        sizing: { type: 'crop', w: innerW, h: innerH },
      });
    } else {
      const ratio = Math.min(innerW / rotated.width, innerH / rotated.height);
      const drawW = rotated.width * ratio;
      const drawH = rotated.height * ratio;
      slide.addImage({
        data: rotated.dataUrl,
        x: innerX + (innerW - drawW) / 2,
        y: innerY + (innerH - drawH) / 2,
        w: drawW,
        h: drawH,
      });
    }
  } catch {
    // Keep clean framed empty box if image load fails
  }
}

export async function downloadReportsPptx(
  reports: FiveSReport[],
  filenamePrefix?: string
): Promise<void> {
  if (reports.length === 0) return;

  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 inches (16:9)
  pptx.author = '5S Report System';
  pptx.subject = 'รายงานการทำความสะอาดพื้นที่ 5ส (F-5S-SDT-02)';

  const slideW = 13.333;
  const marginX = 0.73;
  const contentW = slideW - marginX * 2; // 11.873
  const colGap = 0.17;
  const colW = (contentW - colGap) / 2; // 5.8515

  for (const report of reports) {
    const slide = pptx.addSlide();
    slide.background = { color: 'FFFFFF' };

    // 1. Logo (Top Left)
    if (report.customLogoUrl) {
      slide.addImage({
        data: report.customLogoUrl,
        x: marginX,
        y: 0.36,
        w: 1.4,
        h: 0.65,
        sizing: { type: 'contain', w: 1.4, h: 0.65 },
      });
    } else {
      slide.addShape('roundRect', {
        x: marginX,
        y: 0.36,
        w: 1.24,
        h: 0.65,
        rectRadius: 0.16,
        fill: { color: 'FFFFFF' },
        line: { color: '1E3264', pt: 1.5 },
      });
      slide.addShape('roundRect', {
        x: marginX + 0.045,
        y: 0.405,
        w: 1.15,
        h: 0.56,
        rectRadius: 0.13,
        fill: { color: '1E3264' },
        line: { color: '1E3264', pt: 0 },
      });
      slide.addText(report.logoText.trim() || 'PCG', {
        x: marginX + 0.045,
        y: 0.405,
        w: 1.15,
        h: 0.56,
        align: 'center',
        valign: 'middle',
        bold: true,
        color: 'FFFFFF',
        fontFace: 'Arial',
        fontSize: (report.logoText.trim() || 'PCG').length > 4 ? 15 : 21,
      });
    }

    // 2. Center Title
    const pillar = report.pillar.trim() || 'สะอาด';
    slide.addText(`5ส. (...${pillar}...)`, {
      x: 2.2,
      y: 0.34,
      w: slideW - 4.4,
      h: 0.7,
      align: 'center',
      valign: 'middle',
      bold: true,
      color: '000000',
      fontFace: 'TH SarabunPSK',
      fontSize: 34,
    });

    // 3. Navy Column Headers
    const headerY = 1.18;
    const headerH = 0.58;
    const col1X = marginX;
    const col2X = marginX + colW + colGap;

    slide.addShape('rect', {
      x: col1X,
      y: headerY,
      w: colW,
      h: headerH,
      fill: { color: '002060' },
      line: { color: '002060', pt: 0 },
    });
    slide.addText('ก่อนปรับปรุง', {
      x: col1X,
      y: headerY,
      w: colW,
      h: headerH,
      align: 'center',
      valign: 'middle',
      bold: true,
      color: 'FFFFFF',
      fontFace: 'TH SarabunPSK',
      fontSize: 26,
    });

    slide.addShape('rect', {
      x: col2X,
      y: headerY,
      w: colW,
      h: headerH,
      fill: { color: '002060' },
      line: { color: '002060', pt: 0 },
    });
    slide.addText('หลังปรับปรุง', {
      x: col2X,
      y: headerY,
      w: colW,
      h: headerH,
      align: 'center',
      valign: 'middle',
      bold: true,
      color: 'FFFFFF',
      fontFace: 'TH SarabunPSK',
      fontSize: 26,
    });

    // 4. Photo Frames
    const boxY = 1.81;
    const boxH = 3.5;
    await addPhotoToSlide(slide, report.beforePhoto, col1X, boxY, colW, boxH);
    await addPhotoToSlide(slide, report.afterPhoto, col2X, boxY, colW, boxH);

    // 5. Details Box
    const infoY = 5.48;
    const infoH = 1.38;
    slide.addShape('rect', {
      x: marginX,
      y: infoY,
      w: contentW,
      h: infoH,
      fill: { color: 'FFFFFF' },
      line: { color: '000000', pt: 1.5 },
    });

    const detailsLines = [
      `พื้นที่ : ...... ${report.area || ''}`,
      `ปรับปรุง : ... ${report.improvement || ''}`,
      `ประโยชน์ที่ได้รับ : ...${report.benefit || ''}`,
      `วันที่ดำเนินการ : ${formatTemplateBuddhistDate(report.dateIso)}`,
    ].join('\n');

    slide.addText(detailsLines, {
      x: marginX + 0.15,
      y: infoY + 0.06,
      w: contentW - 0.3,
      h: infoH - 0.12,
      align: 'left',
      valign: 'top',
      color: '000000',
      fontFace: 'TH SarabunPSK',
      fontSize: 20,
      lineSpacingMultiple: 1.15,
    });

    // 6. Document Control Footer
    const footerText = `${report.docCode.trim() || 'F-5S-SDT-02 Rev.00'} วันที่บังคับใช้ ${
      report.effectiveDate.trim() || '20/07/2567'
    }`;
    slide.addText(footerText, {
      x: marginX,
      y: 6.95,
      w: contentW,
      h: 0.36,
      align: 'left',
      valign: 'middle',
      color: '000000',
      fontFace: 'TH SarabunPSK',
      fontSize: 18,
    });
  }

  const first = reports[0];
  const datePart = formatFileThaiDate(first.dateIso);
  const safeName =
    filenamePrefix ||
    (reports.length === 1
      ? `รายงาน5ส_${(first.area || 'พื้นที่5ส')
          .trim()
          .replace(/[\\/:*?"<>|]+/g, '_')
          .slice(0, 28)}_${datePart}`
      : `รวมรายงาน5ส_${reports.length}รายการ_${datePart}`);

  await pptx.writeFile({ fileName: `${safeName}.pptx` });
}
