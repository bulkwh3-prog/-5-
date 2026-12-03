import React, { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AREA_PRESETS,
  BENEFIT_PRESETS,
  FIVE_S_PILLARS,
  type FiveSReport,
} from '../types/report';
import {
  formatTemplateBuddhistDate,
  getTodayIsoDate,
} from '../utils/dateUtils';
import { processUploadedImage } from '../utils/imageUtils';
import { PhotoUploadCard } from './PhotoUploadCard';

interface ReportFormPanelProps {
  report: FiveSReport;
  onChange: (updater: (prev: FiveSReport) => FiveSReport) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
  beforeInputRef: React.RefObject<HTMLInputElement | null>;
  afterInputRef: React.RefObject<HTMLInputElement | null>;
  onSwitchToAiMatch?: () => void;
}

export const ReportFormPanel: React.FC<ReportFormPanelProps> = ({
  report,
  onChange,
  onNotify,
  beforeInputRef,
  afterInputRef,
  onSwitchToAiMatch,
}) => {
  const [showDocSettings, setShowDocSettings] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const handleSwapPhotos = () => {
    onChange((prev) => ({
      ...prev,
      beforePhoto: prev.afterPhoto,
      afterPhoto: prev.beforePhoto,
    }));
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('เบราว์เซอร์นี้ไม่รองรับการระบุตำแหน่ง GPS');
      return;
    }

    setIsLocating(true);
    setGpsStatus(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const coordsText = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        let resolvedPlace = '';

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&accept-language=th`
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data?.address;
            const parts = [
              addr?.building || addr?.industrial || addr?.commercial || addr?.road,
              addr?.suburb || addr?.village || addr?.town,
              addr?.city || addr?.county || addr?.state,
            ].filter(Boolean);
            if (parts.length > 0) {
              resolvedPlace = parts.slice(0, 2).join(' ');
            }
          }
        } catch {
          // Reverse geocoding is optional; fall back to coordinates cleanly
        }

        const locationLabel = resolvedPlace
          ? `${resolvedPlace} (${coordsText})`
          : `พิกัด ${coordsText}`;

        onChange((prev) => ({
          ...prev,
          gpsCoords: coordsText,
          area: prev.area.trim()
            ? `${prev.area.trim()} (${coordsText})`
            : locationLabel,
        }));
        setGpsStatus(`ดึงพิกัดสำเร็จ: ${coordsText}`);
        setIsLocating(false);
      },
      (err) => {
        const msg =
          err.code === err.PERMISSION_DENIED
            ? 'ไม่ได้รับอนุญาตให้เข้าถึงตำแหน่ง กรุณาเปิดสิทธิ์ Location หรือพิมพ์ชื่อพื้นที่เอง'
            : 'ไม่สามารถดึงพิกัด GPS ได้ในขณะนี้ กรุณาพิมพ์ชื่อพื้นที่เอง';
        setGpsStatus(msg);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCustomLogoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processUploadedImage(file, 400);
      onChange((prev) => ({ ...prev, customLogoUrl: dataUrl }));
    } catch {
      onNotify('ไม่สามารถอัปโหลดรูปโลโก้ได้', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
      {/* Section 1: Before & After Photos */}
      <section className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              รูปถ่ายก่อนและหลังปรับปรุง
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              อัปโหลดหรือถ่ายภาพหน้างานเพื่อแสดงเปรียบเทียบในแบบฟอร์ม
            </p>
          </div>
          {(report.beforePhoto || report.afterPhoto) && (
            <button
              type="button"
              onClick={handleSwapPhotos}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              สลับรูป
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <PhotoUploadCard
            label="ก่อนปรับปรุง"
            photo={report.beforePhoto}
            inputRef={beforeInputRef}
            onChange={(photo) =>
              onChange((prev) => ({ ...prev, beforePhoto: photo }))
            }
            onError={(msg) => onNotify(msg, 'error')}
          />
          <PhotoUploadCard
            label="หลังปรับปรุง"
            photo={report.afterPhoto}
            inputRef={afterInputRef}
            onChange={(photo) =>
              onChange((prev) => ({ ...prev, afterPhoto: photo }))
            }
            onError={(msg) => onNotify(msg, 'error')}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={report.stampPhotoMeta}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, stampPhotoMeta: e.target.checked }))
              }
              className="w-4 h-4 rounded border-slate-300 accent-[#002060]"
            />
            <span className="text-xs text-slate-600">
              ประทับวันที่และชื่อพื้นที่บนมุมรูป
            </span>
          </label>

          {onSwitchToAiMatch && (
            <button
              type="button"
              onClick={onSwitchToAiMatch}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#002060] hover:text-blue-900 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              ใส่หลายรูปให้ AI จับคู่ก่อน-หลัง
            </button>
          )}
        </div>
      </section>

      {/* Section 2: 5S Details & Location */}
      <section className="p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          รายละเอียดการทำความสะอาด (5ส)
        </h2>

        {/* 5S Pillar Selector */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700">
            หัวข้อ 5ส (แสดงบนหัวเอกสาร)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {FIVE_S_PILLARS.map((item) => {
              const active = report.pillar === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({ ...prev, pillar: item.value }))
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#002060] text-white border-[#002060]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {item.value}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={report.pillar}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, pillar: e.target.value }))
            }
            placeholder="เช่น สะอาด"
            className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#002060]/20 focus:border-[#002060]"
          />
        </div>

        {/* Location / Area */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="field-area"
              className="block text-sm font-medium text-slate-700"
            >
              พื้นที่ / ตำแหน่งสถานที่
            </label>
            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={isLocating}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#002060] hover:text-blue-900 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {isLocating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <MapPin className="w-3.5 h-3.5" />
              )}
              {isLocating ? 'กำลังดึงพิกัด...' : 'ระบุพิกัด GPS อัตโนมัติ'}
            </button>
          </div>
          <input
            id="field-area"
            type="text"
            value={report.area}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, area: e.target.value }))
            }
            placeholder="เช่น คลังวัตถุดิบ"
            className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#002060]/20 focus:border-[#002060]"
          />
          {gpsStatus && (
            <p className="text-xs text-slate-500">{gpsStatus}</p>
          )}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {AREA_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() =>
                  onChange((prev) => ({ ...prev, area: preset }))
                }
                className="px-2.5 py-1 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer whitespace-nowrap"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Improvement Description */}
        <div className="space-y-1.5">
          <label
            htmlFor="field-improvement"
            className="block text-sm font-medium text-slate-700"
          >
            ปรับปรุง (รายละเอียดการทำความสะอาด)
          </label>
          <input
            id="field-improvement"
            type="text"
            value={report.improvement}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, improvement: e.target.value }))
            }
            placeholder="เช่น ทำความสะอาดพื้นที่WH4"
            className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#002060]/20 focus:border-[#002060]"
          />
        </div>

        {/* Benefits Gained */}
        <div className="space-y-2">
          <label
            htmlFor="field-benefit"
            className="block text-sm font-medium text-slate-700"
          >
            ประโยชน์ที่ได้รับ
          </label>
          <input
            id="field-benefit"
            type="text"
            value={report.benefit}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, benefit: e.target.value }))
            }
            placeholder="เช่น พื้นที่ในการทำงานสะอาด เป็นระเบียบเรียบร้อย"
            className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#002060]/20 focus:border-[#002060]"
          />
          <div className="flex flex-wrap gap-1.5">
            {BENEFIT_PRESETS.slice(0, 2).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() =>
                  onChange((prev) => ({ ...prev, benefit: preset }))
                }
                className="px-2.5 py-1 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer text-left truncate max-w-full"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Automatic Thai Date */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="field-date"
              className="block text-sm font-medium text-slate-700"
            >
              วันที่ดำเนินการ (พ.ศ. อัตโนมัติ)
            </label>
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  dateIso: getTodayIsoDate(),
                  autoDate: true,
                }))
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-[#002060] hover:text-blue-900 cursor-pointer whitespace-nowrap"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              ใช้วันนี้
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
            <input
              id="field-date"
              type="date"
              value={report.dateIso}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  dateIso: e.target.value || getTodayIsoDate(),
                  autoDate: false,
                }))
              }
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#002060]/20 focus:border-[#002060]"
            />
            <div className="px-3 py-2 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg tabular-nums truncate">
              พ.ศ. : {formatTemplateBuddhistDate(report.dateIso)}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Collapsible Document Control & Logo */}
      <section className="p-5">
        <button
          type="button"
          onClick={() => setShowDocSettings((v) => !v)}
          className="w-full flex items-center justify-between text-sm font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
        >
          <span>ตั้งค่าโลโก้และรหัสแบบฟอร์ม ({report.docCode})</span>
          {showDocSettings ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showDocSettings && (
          <div className="mt-4 space-y-3.5 pt-3 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600">
                  ชื่อย่อโลโก้ (มุมซ้ายบน)
                </label>
                <input
                  type="text"
                  value={report.logoText}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, logoText: e.target.value }))
                  }
                  placeholder="PCG"
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#002060]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600">
                  หรืออัปโหลดรูปโลโก้เอง
                </label>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCustomLogoUpload}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    {report.customLogoUrl ? 'เปลี่ยนโลโก้' : 'เลือกไฟล์โลโก้'}
                  </button>
                  {report.customLogoUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({ ...prev, customLogoUrl: undefined }))
                      }
                      title="กลับไปใช้โลโก้ PCG เริ่มต้น"
                      className="p-1.5 text-slate-500 hover:text-red-600 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600">
                  รหัสเอกสาร
                </label>
                <input
                  type="text"
                  value={report.docCode}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, docCode: e.target.value }))
                  }
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md tabular-nums focus:outline-none focus:border-[#002060]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600">
                  วันที่บังคับใช้
                </label>
                <input
                  type="text"
                  value={report.effectiveDate}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      effectiveDate: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md tabular-nums focus:outline-none focus:border-[#002060]"
                />
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
