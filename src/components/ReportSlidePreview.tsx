import React from 'react';
import { ImagePlus } from 'lucide-react';
import type { FiveSReport, PhotoItem } from '../types/report';
import {
  formatCompactThaiDate,
  formatTemplateBuddhistDate,
  formatTimeStamp,
} from '../utils/dateUtils';

interface ReportSlidePreviewProps {
  report: FiveSReport;
  interactive?: boolean;
  onSelectPhotoSlot?: (slot: 'before' | 'after') => void;
  className?: string;
}

function PhotoFrameContent({
  photo,
  label,
  interactive,
  onClick,
  stampMeta,
  area,
  dateIso,
}: {
  photo: PhotoItem | null;
  label: string;
  interactive?: boolean;
  onClick?: () => void;
  stampMeta: boolean;
  area: string;
  dateIso: string;
}) {
  if (!photo) {
    if (!interactive) {
      return <div className="w-full h-full bg-white" />;
    }
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full h-full bg-white hover:bg-slate-50/90 transition-colors flex flex-col items-center justify-center gap-[0.8cqw] text-slate-400 hover:text-slate-600 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#002060]"
      >
        <ImagePlus className="w-[3.2cqw] h-[3.2cqw] text-slate-300 group-hover:text-[#002060] transition-colors" />
        <span className="text-[1.35cqw] font-medium text-slate-500">
          คลิกเพื่อเพิ่มรูป{label}
        </span>
      </button>
    );
  }

  const isRotatedOdd = photo.rotation === 90 || photo.rotation === 270;
  const stampDate = formatCompactThaiDate(dateIso);
  const stampTime = formatTimeStamp(photo.capturedAt);
  const stampParts = [stampDate, stampTime, area.trim()].filter(Boolean);

  return (
    <div
      onClick={interactive ? onClick : undefined}
      className={`relative w-full h-full overflow-hidden bg-white flex items-center justify-center ${
        interactive ? 'cursor-pointer group' : ''
      }`}
    >
      <img
        src={photo.dataUrl}
        alt={`รูปภาพ${label}`}
        referrerPolicy="no-referrer"
        style={{
          transform: `rotate(${photo.rotation}deg)${isRotatedOdd && photo.fit === 'cover' ? ' scale(1.42)' : ''}`,
        }}
        className={`w-full h-full transition-transform duration-150 ${
          photo.fit === 'cover' ? 'object-cover' : 'object-contain'
        }`}
      />
      {stampMeta && stampParts.length > 0 && (
        <div className="absolute bottom-[0.6cqw] right-[0.6cqw] bg-black/70 text-white px-[0.8cqw] py-[0.3cqw] text-[1.05cqw] leading-tight font-sans tabular-nums">
          {stampParts.join(' · ')}
        </div>
      )}
      {interactive && (
        <div className="no-print absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
          <span className="bg-white/95 text-slate-900 px-[1.2cqw] py-[0.5cqw] text-[1.15cqw] font-medium shadow-sm">
            เปลี่ยนรูป{label}
          </span>
        </div>
      )}
    </div>
  );
}

export const ReportSlidePreview: React.FC<ReportSlidePreviewProps> = ({
  report,
  interactive = false,
  onSelectPhotoSlot,
  className = '',
}) => {
  const pillarText = report.pillar.trim() || 'สะอาด';
  const formattedDate = formatTemplateBuddhistDate(report.dateIso);

  return (
    <div
      style={{ containerType: 'inline-size' }}
      className={`w-full aspect-[16/9] bg-white text-black font-doc select-none relative overflow-hidden ${className}`}
    >
      <div className="w-full h-full flex flex-col px-[5.5cqw] pt-[3.0cqw] pb-[1.6cqw]">
        {/* Top Header: PCG Badge + 5S Title */}
        <div className="relative flex items-center justify-center h-[5.2cqw] shrink-0">
          {/* Logo Badge (Left-aligned) */}
          <div className="absolute left-0 top-0 bottom-0 flex items-center">
            {report.customLogoUrl ? (
              <img
                src={report.customLogoUrl}
                alt={report.logoText || 'โลโก้องค์กร'}
                referrerPolicy="no-referrer"
                className="h-[4.9cqw] max-w-[14cqw] object-contain"
              />
            ) : (
              <svg
                viewBox="0 0 120 64"
                className="h-[4.85cqw] w-auto"
                aria-label={report.logoText || 'PCG'}
              >
                <rect
                  x="2"
                  y="2"
                  width="116"
                  height="60"
                  rx="13"
                  fill="#ffffff"
                  stroke="#1E3264"
                  strokeWidth="2.5"
                />
                <rect
                  x="6.5"
                  y="6.5"
                  width="107"
                  height="51"
                  rx="9.5"
                  fill="#1E3264"
                />
                <text
                  x="60"
                  y="42"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontFamily="IBM Plex Sans Thai, Arial, sans-serif"
                  fontWeight="700"
                  fontSize={
                    (report.logoText || 'PCG').length > 4 ? '22' : '31'
                  }
                  letterSpacing="1"
                >
                  {report.logoText.trim() || 'PCG'}
                </text>
              </svg>
            )}
          </div>

          {/* Center Title */}
          <h2 className="text-[3.25cqw] font-bold tracking-tight text-black leading-none">
            5ส. ({`...${pillarText}...`})
          </h2>
        </div>

        {/* Main Before / After Columns */}
        <div className="mt-[0.8cqw] flex-1 min-h-0 grid grid-cols-2 gap-[1.3cqw]">
          {/* Before Column */}
          <div className="flex flex-col min-h-0">
            <div className="h-[4.45cqw] bg-[#002060] text-white flex items-center justify-center shrink-0">
              <span className="text-[2.25cqw] font-semibold leading-none tracking-wide">
                ก่อนปรับปรุง
              </span>
            </div>
            <div
              className="mt-[0.3cqw] flex-1 min-h-0 bg-white overflow-hidden"
              style={{ border: 'max(1.25px, 0.14cqw) solid #000000' }}
            >
              <PhotoFrameContent
                photo={report.beforePhoto}
                label="ก่อนปรับปรุง"
                interactive={interactive}
                onClick={() => onSelectPhotoSlot?.('before')}
                stampMeta={report.stampPhotoMeta}
                area={report.area}
                dateIso={report.dateIso}
              />
            </div>
          </div>

          {/* After Column */}
          <div className="flex flex-col min-h-0">
            <div className="h-[4.45cqw] bg-[#002060] text-white flex items-center justify-center shrink-0">
              <span className="text-[2.25cqw] font-semibold leading-none tracking-wide">
                หลังปรับปรุง
              </span>
            </div>
            <div
              className="mt-[0.3cqw] flex-1 min-h-0 bg-white overflow-hidden"
              style={{ border: 'max(1.25px, 0.14cqw) solid #000000' }}
            >
              <PhotoFrameContent
                photo={report.afterPhoto}
                label="หลังปรับปรุง"
                interactive={interactive}
                onClick={() => onSelectPhotoSlot?.('after')}
                stampMeta={report.stampPhotoMeta}
                area={report.area}
                dateIso={report.dateIso}
              />
            </div>
          </div>
        </div>

        {/* Bottom Details Box */}
        <div
          className="mt-[1.35cqw] bg-white px-[1.15cqw] py-[0.7cqw] shrink-0"
          style={{ border: 'max(1.25px, 0.14cqw) solid #000000' }}
        >
          <div className="text-[1.68cqw] leading-[1.36] text-black space-y-[0.08cqw]">
            <p className="truncate">
              พื้นที่ : ...... {report.area || ''}
            </p>
            <p className="truncate">
              ปรับปรุง : ... {report.improvement || ''}
            </p>
            <p className="truncate">
              ประโยชน์ที่ได้รับ : ...{report.benefit || ''}
            </p>
            <p className="truncate tabular-nums">
              วันที่ดำเนินการ : {formattedDate}
            </p>
          </div>
        </div>

        {/* Document Control Footer */}
        <div className="mt-[0.95cqw] shrink-0 text-[1.42cqw] leading-none text-black tabular-nums">
          {report.docCode.trim() || 'F-5S-SDT-02 Rev.00'} วันที่บังคับใช้{' '}
          {report.effectiveDate.trim() || '20/07/2567'}
        </div>
      </div>
    </div>
  );
};
