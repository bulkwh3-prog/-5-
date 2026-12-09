import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  CalendarCheck,
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  Images,
  Link2,
  Loader2,
  Printer,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AREA_PRESETS,
  FIVE_S_PILLARS,
  type FiveSReport,
} from '../types/report';
import {
  formatTemplateBuddhistDate,
  getTodayIsoDate,
} from '../utils/dateUtils';
import { createAiThumbnail, processUploadedImage } from '../utils/imageUtils';

interface UploadedBatchPhoto {
  id: string;
  name: string;
  dataUrl: string;
  capturedAt: string;
}

interface MatchedDraftPair {
  id: string;
  beforePhotoId: string;
  afterPhotoId: string;
  pillar: string;
  area: string;
  improvement: string;
  benefit: string;
  reason: string;
  saved: boolean;
}

interface ApiMatchPair {
  beforeIndex: number;
  afterIndex: number;
  pillar: string;
  area: string;
  improvement: string;
  benefit: string;
  reason: string;
}

interface ApiMatchResponse {
  pairs: ApiMatchPair[];
  unmatchedIndices: number[];
  unmatchedReason?: string;
  error?: string;
}

interface AiPhotoMatcherViewProps {
  templateMeta: {
    logoText: string;
    customLogoUrl?: string;
    docCode: string;
    effectiveDate: string;
    stampPhotoMeta: boolean;
  };
  onOpenInEditor: (report: FiveSReport) => void;
  onSaveReports: (reports: FiveSReport[]) => Promise<void>;
  onDownloadAllPng: (
    reports: FiveSReport[],
    onProgress?: (current: number, total: number) => void
  ) => Promise<void>;
  onDownloadPptx: (reports: FiveSReport[]) => Promise<void>;
  onPrintBatch: (reports: FiveSReport[]) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

const MAX_BATCH_PHOTOS = 20;

export const AiPhotoMatcherView: React.FC<AiPhotoMatcherViewProps> = ({
  templateMeta,
  onOpenInEditor,
  onSaveReports,
  onDownloadAllPng,
  onDownloadPptx,
  onPrintBatch,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photos, setPhotos] = useState<UploadedBatchPhoto[]>([]);
  const [defaultArea, setDefaultArea] = useState('คลังวัตถุดิบ');
  const [dateIso, setDateIso] = useState(() => getTodayIsoDate());
  const [isDragging, setIsDragging] = useState(false);
  const [isPreparingFiles, setIsPreparingFiles] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [pngProgress, setPngProgress] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pairs, setPairs] = useState<MatchedDraftPair[]>([]);
  const [unmatchedIds, setUnmatchedIds] = useState<string[]>([]);
  const [unmatchedNote, setUnmatchedNote] = useState<string | null>(null);
  const [manualSelection, setManualSelection] = useState<string[]>([]);

  const photoMap = new Map(photos.map((p) => [p.id, p]));

  const handleFilesAdded = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/')
    );
    if (incoming.length === 0) {
      onNotify('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WEBP)', 'error');
      return;
    }

    const remainingSlots = MAX_BATCH_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      onNotify(`อัปโหลดได้สูงสุด ${MAX_BATCH_PHOTOS} รูปต่อครั้ง`, 'error');
      return;
    }

    const slice = incoming.slice(0, remainingSlots);
    if (incoming.length > remainingSlots) {
      onNotify(
        `รับเพิ่มได้อีก ${remainingSlots} รูป (สูงสุด ${MAX_BATCH_PHOTOS} รูปต่อครั้ง)`
      );
    }

    setIsPreparingFiles(true);
    setErrorMsg(null);
    try {
      const processed: UploadedBatchPhoto[] = [];
      for (const file of slice) {
        const dataUrl = await processUploadedImage(file, 1600);
        processed.push({
          id: crypto.randomUUID
            ? crypto.randomUUID()
            : `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          dataUrl,
          capturedAt: new Date(file.lastModified || Date.now()).toISOString(),
        });
      }
      setPhotos((prev) => [...prev, ...processed]);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์รูปภาพได้',
        'error'
      );
    } finally {
      setIsPreparingFiles(false);
    }
  };

  const handleRemovePhoto = (photoId: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    setPairs((prev) =>
      prev.filter(
        (pair) => pair.beforePhotoId !== photoId && pair.afterPhotoId !== photoId
      )
    );
    setUnmatchedIds((prev) => prev.filter((id) => id !== photoId));
    setManualSelection((prev) => prev.filter((id) => id !== photoId));
  };

  const handleClearAll = () => {
    setPhotos([]);
    setPairs([]);
    setUnmatchedIds([]);
    setUnmatchedNote(null);
    setManualSelection([]);
    setErrorMsg(null);
  };

  const handleAnalyzeWithAi = async () => {
    if (photos.length < 2) {
      setErrorMsg('กรุณาอัปโหลดอย่างน้อย 2 รูปภาพเพื่อให้ AI จับคู่ก่อน-หลัง');
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);
    setManualSelection([]);

    try {
      const payloadImages = await Promise.all(
        photos.map(async (photo, index) => {
          const thumb = await createAiThumbnail(photo.dataUrl, 512);
          return {
            index,
            mimeType: thumb.mimeType,
            data: thumb.data,
          };
        })
      );

      const response = await fetch('/api/match-photos', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          images: payloadImages,
          defaultArea: defaultArea.trim(),
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      const rawText = await response.text();
      let data: ApiMatchResponse | null = null;

      if (contentType.includes('application/json') || rawText.trim().startsWith('{')) {
        try {
          data = JSON.parse(rawText) as ApiMatchResponse;
        } catch {
          data = null;
        }
      }

      if (!data) {
        if (response.status === 413) {
          throw new Error(
            'ขนาดไฟล์รูปภาพรวมใหญ่เกินไป กรุณาลดจำนวนรูปภาพต่อครั้งแล้วลองใหม่'
          );
        }
        if (response.status === 502 || response.status === 504) {
          throw new Error(
            'การวิเคราะห์ใช้เวลานานเกินกำหนด กรุณาลองใหม่อีกครั้งหรือลดจำนวนรูปต่อรอบ'
          );
        }
        const isCookieRedirect =
          response.redirected ||
          response.url.includes('__cookie_check') ||
          rawText.includes('__cookie_check');
        if (isCookieRedirect) {
          throw new Error(
            'เซสชันการยืนยันตัวตนหมดอายุหรือเบราว์เซอร์บล็อกคุกกี้ กรุณารีเฟรชหน้าเว็บ (F5) หรือเปิดในแท็บใหม่แล้วลองอีกครั้ง'
          );
        }
        const isWarmupOrTimeout =
          rawText.toLowerCase().includes('warmup') ||
          rawText.toLowerCase().includes('starting') ||
          rawText.toLowerCase().includes('waking');
        if (isWarmupOrTimeout) {
          throw new Error(
            'เซิร์ฟเวอร์กำลังเตรียมพร้อมหรือใช้เวลาวิเคราะห์นานเกินกำหนด กรุณารอสักครู่แล้วกดวิเคราะห์ใหม่อีกครั้ง (หากอัปโหลดหลายรูป แนะนำให้แบ่งส่งครั้งละ 4–10 รูป)'
          );
        }
        const isSpaHtml = rawText.includes('ระบบบันทึกรายงาน 5ส');
        if (isSpaHtml) {
          throw new Error(
            `โหมดที่เปิดอยู่ (${window.location.host}) ยังไม่ได้เชื่อมต่อเซิร์ฟเวอร์ API (HTTP ${response.status}) กรุณารีเฟรชหน้าเว็บหรือเปิดผ่านลิงก์หลักของแอปอีกครั้ง`
          );
        }
        throw new Error(
          'เซิร์ฟเวอร์กำลังเตรียมพร้อมหรือใช้งานหนาแน่นชั่วคราว กรุณารอสักครู่แล้วกดวิเคราะห์ใหม่อีกครั้ง'
        );
      }

      if (!response.ok) {
        throw new Error(data.error || 'ไม่สามารถวิเคราะห์รูปภาพด้วย AI ได้');
      }

      const nextPairs: MatchedDraftPair[] = (data.pairs || [])
        .map((pair) => {
          const beforePhoto = photos[pair.beforeIndex];
          const afterPhoto = photos[pair.afterIndex];
          if (!beforePhoto || !afterPhoto) return null;
          return {
            id: crypto.randomUUID
              ? crypto.randomUUID()
              : `pair-${Date.now()}-${pair.beforeIndex}-${pair.afterIndex}`,
            beforePhotoId: beforePhoto.id,
            afterPhotoId: afterPhoto.id,
            pillar: pair.pillar || 'สะอาด',
            area: pair.area || defaultArea.trim() || 'คลังวัตถุดิบ',
            improvement: pair.improvement || '',
            benefit:
              pair.benefit || 'พื้นที่ในการทำงานสะอาด เป็นระเบียบเรียบร้อย',
            reason: pair.reason || '',
            saved: false,
          };
        })
        .filter((x): x is MatchedDraftPair => x !== null);

      const nextUnmatched = (data.unmatchedIndices || [])
        .map((idx) => photos[idx]?.id)
        .filter((id): id is string => Boolean(id));

      setPairs(nextPairs);
      setUnmatchedIds(nextUnmatched);
      setUnmatchedNote(data.unmatchedReason || null);

      if (nextPairs.length > 0) {
        onNotify(
          `AI จับคู่และแยกก่อน-หลังสำเร็จ ${nextPairs.length} คู่` +
            (nextUnmatched.length > 0
              ? ` (เหลือรูปที่ยังไม่เข้าคู่ ${nextUnmatched.length} รูป)`
              : '')
        );
      } else {
        onNotify('AI ไม่พบรูปที่ถ่ายจากพื้นที่เดียวกัน คุณสามารถเลือกจับคู่เองด้านล่างได้', 'error');
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดในการเชื่อมต่อ AI';
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const buildReportFromPair = (pair: MatchedDraftPair): FiveSReport | null => {
    const before = photoMap.get(pair.beforePhotoId);
    const after = photoMap.get(pair.afterPhotoId);
    if (!before || !after) return null;
    const now = new Date().toISOString();
    return {
      id: pair.id,
      pillar: pair.pillar.trim() || 'สะอาด',
      area: pair.area.trim() || defaultArea.trim() || 'คลังวัตถุดิบ',
      improvement: pair.improvement.trim(),
      benefit:
        pair.benefit.trim() || 'พื้นที่ในการทำงานสะอาด เป็นระเบียบเรียบร้อย',
      dateIso,
      autoDate: dateIso === getTodayIsoDate(),
      logoText: templateMeta.logoText,
      customLogoUrl: templateMeta.customLogoUrl,
      docCode: templateMeta.docCode,
      effectiveDate: templateMeta.effectiveDate,
      stampPhotoMeta: templateMeta.stampPhotoMeta,
      beforePhoto: {
        dataUrl: before.dataUrl,
        rotation: 0,
        fit: 'cover',
        capturedAt: before.capturedAt,
      },
      afterPhoto: {
        dataUrl: after.dataUrl,
        rotation: 0,
        fit: 'cover',
        capturedAt: after.capturedAt,
      },
      createdAt: now,
      updatedAt: now,
    };
  };

  const getAllReports = (): FiveSReport[] =>
    pairs
      .map(buildReportFromPair)
      .filter((r): r is FiveSReport => r !== null);

  const handleSwapPair = (pairId: string) => {
    setPairs((prev) =>
      prev.map((p) =>
        p.id === pairId
          ? {
              ...p,
              beforePhotoId: p.afterPhotoId,
              afterPhotoId: p.beforePhotoId,
              saved: false,
            }
          : p
      )
    );
  };

  const handleUpdatePair = (
    pairId: string,
    patch: Partial<MatchedDraftPair>
  ) => {
    setPairs((prev) =>
      prev.map((p) => (p.id === pairId ? { ...p, ...patch, saved: false } : p))
    );
  };

  const handleDeletePair = (pairId: string) => {
    const target = pairs.find((p) => p.id === pairId);
    setPairs((prev) => prev.filter((p) => p.id !== pairId));
    if (target) {
      setUnmatchedIds((prev) => [
        ...prev,
        target.beforePhotoId,
        target.afterPhotoId,
      ]);
    }
  };

  const handleSaveSinglePair = async (pair: MatchedDraftPair) => {
    const built = buildReportFromPair(pair);
    if (!built) return;
    await onSaveReports([built]);
    setPairs((prev) =>
      prev.map((p) => (p.id === pair.id ? { ...p, saved: true } : p))
    );
  };

  const handleSaveAllPairs = async () => {
    const all = getAllReports();
    if (all.length === 0) return;
    setIsSavingAll(true);
    try {
      await onSaveReports(all);
      setPairs((prev) => prev.map((p) => ({ ...p, saved: true })));
    } finally {
      setIsSavingAll(false);
    }
  };

  const toggleManualSelect = (photoId: string) => {
    setManualSelection((prev) => {
      if (prev.includes(photoId)) {
        return prev.filter((id) => id !== photoId);
      }
      if (prev.length >= 2) {
        return [prev[1], photoId];
      }
      return [...prev, photoId];
    });
  };

  const handleManualPair = () => {
    if (manualSelection.length !== 2) return;
    const [firstId, secondId] = manualSelection;
    const newPair: MatchedDraftPair = {
      id: crypto.randomUUID
        ? crypto.randomUUID()
        : `manual-${Date.now()}`,
      beforePhotoId: firstId,
      afterPhotoId: secondId,
      pillar: 'สะอาด',
      area: defaultArea.trim() || 'คลังวัตถุดิบ',
      improvement: 'ทำความสะอาดและจัดระเบียบพื้นที่',
      benefit: 'พื้นที่ในการทำงานสะอาด เป็นระเบียบเรียบร้อย',
      reason: 'จับคู่ด้วยตนเอง (กดสลับก่อน-หลังได้หากต้องการ)',
      saved: false,
    };
    setPairs((prev) => [...prev, newPair]);
    setUnmatchedIds((prev) =>
      prev.filter((id) => id !== firstId && id !== secondId)
    );
    setManualSelection([]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            จัดคู่รูปก่อน-หลังอัตโนมัติด้วย AI
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            อัปโหลดรูปถ่ายหน้างานหลายๆ รูปพร้อมกัน AI จะวิเคราะห์จุดเดียวกัน จับคู่ให้ และแยกว่ารูปไหนคือก่อนหรือหลังปรับปรุงโดยอัตโนมัติ
          </p>
        </div>
        {photos.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            ล้างรูปภาพทั้งหมด
          </button>
        )}
      </div>

      {/* Step 1: Multi-Photo Upload & Defaults */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {/* Default Area + Date Bar */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6 space-y-1.5">
            <label
              htmlFor="batch-default-area"
              className="block text-xs font-medium text-slate-700"
            >
              พื้นที่หลัก (ช่วยให้ AI ระบุชื่อสถานที่ได้ตรงขึ้น)
            </label>
            <input
              id="batch-default-area"
              type="text"
              value={defaultArea}
              onChange={(e) => setDefaultArea(e.target.value)}
              placeholder="เช่น คลังวัตถุดิบ WH4"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#002060]/20 focus:border-[#002060]"
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {AREA_PRESETS.slice(0, 4).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDefaultArea(preset)}
                  className="px-2 py-0.5 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer whitespace-nowrap"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="batch-date"
                className="block text-xs font-medium text-slate-700"
              >
                วันที่ดำเนินการ (พ.ศ. อัตโนมัติ)
              </label>
              <button
                type="button"
                onClick={() => setDateIso(getTodayIsoDate())}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#002060] hover:underline cursor-pointer"
              >
                <CalendarCheck className="w-3 h-3" />
                วันนี้
              </button>
            </div>
            <input
              id="batch-date"
              type="date"
              value={dateIso}
              onChange={(e) => setDateIso(e.target.value || getTodayIsoDate())}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:border-[#002060]"
            />
            <p className="text-xs text-slate-500 tabular-nums">
              แบบฟอร์ม: {formatTemplateBuddhistDate(dateIso)}
            </p>
          </div>

          <div className="md:col-span-3 flex md:justify-end">
            <button
              type="button"
              onClick={() => void handleAnalyzeWithAi()}
              disabled={photos.length < 2 || isAnalyzing || isPreparingFiles}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#002060] hover:bg-[#00184a] rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  กำลังวิเคราะห์ ({photos.length} รูป)...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  ให้ AI จับคู่ก่อน-หลัง ({photos.length})
                </>
              )}
            </button>
          </div>
        </div>

        {/* Multi-Photo Dropzone & Thumbnail Pool */}
        <div className="p-5 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              if (e.target.files) {
                void handleFilesAdded(e.target.files);
              }
              e.target.value = '';
            }}
            className="hidden"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files) {
                void handleFilesAdded(e.dataTransfer.files);
              }
            }}
            className={`rounded-xl border border-dashed p-6 text-center transition-colors ${
              isDragging
                ? 'border-[#002060] bg-blue-50/50'
                : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
            }`}
          >
            {isPreparingFiles ? (
              <div className="flex items-center justify-center gap-2 text-sm text-slate-600 py-3">
                <Loader2 className="w-4 h-4 animate-spin text-[#002060]" />
                กำลังเตรียมรูปภาพ...
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Images className="w-8 h-8 text-slate-400" />
                <div className="text-sm font-medium text-slate-800">
                  ลากรูปถ่ายหลายๆ รูปมาวางที่นี่ หรือเลือกพร้อมกันได้สูงสุด {MAX_BATCH_PHOTOS} รูป
                </div>
                <p className="text-xs text-slate-500">
                  ใส่รูปก่อนทำและหลังทำคละกันได้เลย AI จะช่วยหาคู่ที่ตรงกันและเรียงก่อน-หลังให้
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  เลือกหลายรูปภาพ
                </button>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Uploaded Pool Preview */}
          {photos.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                <span>รูปภาพที่อัปโหลดแล้ว {photos.length} / {MAX_BATCH_PHOTOS} รูป</span>
                {photos.length < 2 && (
                  <span className="text-amber-700">
                    เพิ่มอีกอย่างน้อย {2 - photos.length} รูปเพื่อเริ่มจับคู่
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
                {photos.map((photo, index) => (
                  <div
                    key={photo.id}
                    className="relative group aspect-square rounded-lg border border-slate-200 bg-slate-100 overflow-hidden"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={`รูปที่ ${index + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-1 left-1 bg-black/70 text-white text-[11px] font-medium px-1.5 py-0.5 rounded tabular-nums">
                      #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(photo.id)}
                      title="ลบรูปนี้"
                      className="absolute top-1 right-1 p-1 bg-black/70 hover:bg-red-600 text-white rounded opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Step 2: Matched Pairs Results */}
      {pairs.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 tabular-nums">
                ผลการจับคู่ก่อน-หลัง ({pairs.length} คู่)
              </h2>
              <p className="text-xs text-slate-500">
                ตรวจสอบและแก้ไขข้อความได้ทันที หรือกดสลับก่อน-หลังหากต้องการปรับแก้
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSaveAllPairs()}
                disabled={isSavingAll}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#002060] hover:bg-[#00184a] rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {isSavingAll ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                บันทึกทั้งหมดลงคลัง ({pairs.length})
              </button>
              <button
                type="button"
                onClick={async () => {
                  const all = getAllReports();
                  if (all.length === 0) return;
                  setPngProgress(`0/${all.length}`);
                  try {
                    await onDownloadAllPng(all, (current, total) => {
                      setPngProgress(`${current}/${total}`);
                    });
                  } finally {
                    setPngProgress(null);
                  }
                }}
                disabled={pngProgress !== null}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 tabular-nums"
              >
                {pngProgress !== null ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#002060]" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-[#002060]" />
                )}
                {pngProgress !== null
                  ? `กำลังบันทึก PNG (${pngProgress})`
                  : `บันทึก PNG ทุกรูป (${pairs.length})`}
              </button>
              <button
                type="button"
                onClick={() => void onDownloadPptx(getAllReports())}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#002060]" />
                ส่งออก PowerPoint ({pairs.length} สไลด์)
              </button>
              <button
                type="button"
                onClick={() => onPrintBatch(getAllReports())}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                พิมพ์ทั้งหมด (PDF)
              </button>
            </div>
          </div>

          <div className="space-y-5">
            {pairs.map((pair, idx) => {
              const before = photoMap.get(pair.beforePhotoId);
              const after = photoMap.get(pair.afterPhotoId);
              if (!before || !after) return null;

              return (
                <article
                  key={pair.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                >
                  {/* Pair Header */}
                  <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <span className="tabular-nums">คู่ที่ {idx + 1}</span>
                        {pair.saved && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <Check className="w-3.5 h-3.5" />
                            บันทึกแล้ว
                          </span>
                        )}
                      </div>
                      {pair.reason && (
                        <p className="text-xs text-slate-600 mt-0.5">
                          {pair.reason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSwapPair(pair.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        สลับก่อน-หลัง
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const built = buildReportFromPair(pair);
                          if (built) onOpenInEditor(built);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#002060] bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        เปิดในหน้าแก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveSinglePair(pair)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-[#002060] hover:bg-[#00184a] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Save className="w-3.5 h-3.5" />
                        บันทึกคู่นี้
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePair(pair.id)}
                        title="ยกเลิกการจับคู่นี้"
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Side-by-Side Before & After Photos + Editable 5S Fields */}
                  <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-7 grid grid-cols-2 gap-3">
                      <div className="flex flex-col">
                        <div className="bg-[#002060] text-white text-center text-xs font-semibold py-1.5">
                          ก่อนปรับปรุง
                        </div>
                        <div className="mt-1 aspect-[4/3] border border-black bg-white overflow-hidden">
                          <img
                            src={before.dataUrl}
                            alt={`คู่ที่ ${idx + 1} ก่อนปรับปรุง`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>
                      <div className="flex flex-col">
                        <div className="bg-[#002060] text-white text-center text-xs font-semibold py-1.5">
                          หลังปรับปรุง
                        </div>
                        <div className="mt-1 aspect-[4/3] border border-black bg-white overflow-hidden">
                          <img
                            src={after.dataUrl}
                            alt={`คู่ที่ ${idx + 1} หลังปรับปรุง`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-5 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-slate-600">
                            หัวข้อ 5ส
                          </label>
                          <select
                            value={pair.pillar}
                            onChange={(e) =>
                              handleUpdatePair(pair.id, {
                                pillar: e.target.value,
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#002060]"
                          >
                            {FIVE_S_PILLARS.map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.value}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-slate-600">
                            พื้นที่
                          </label>
                          <input
                            type="text"
                            value={pair.area}
                            onChange={(e) =>
                              handleUpdatePair(pair.id, { area: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#002060]"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-slate-600">
                          ปรับปรุง
                        </label>
                        <input
                          type="text"
                          value={pair.improvement}
                          onChange={(e) =>
                            handleUpdatePair(pair.id, {
                              improvement: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#002060]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-slate-600">
                          ประโยชน์ที่ได้รับ
                        </label>
                        <input
                          type="text"
                          value={pair.benefit}
                          onChange={(e) =>
                            handleUpdatePair(pair.id, {
                              benefit: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#002060]"
                        />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Unmatched Photos (with optional manual pairing) */}
      {unmatchedIds.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 tabular-nums">
                รูปที่ยังไม่ได้เข้าคู่ ({unmatchedIds.length} รูป)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {unmatchedNote ||
                  'คลิกเลือกรูป 2 รูป (รูปที่ 1 = ก่อนปรับปรุง, รูปที่ 2 = หลังปรับปรุง) เพื่อจับคู่เองได้'}
              </p>
            </div>
            {manualSelection.length === 2 && (
              <button
                type="button"
                onClick={handleManualPair}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#002060] hover:bg-[#00184a] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Link2 className="w-3.5 h-3.5" />
                จับคู่ 2 รูปที่เลือก
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {unmatchedIds.map((id) => {
              const photo = photoMap.get(id);
              if (!photo) return null;
              const selectOrder = manualSelection.indexOf(id);
              const isSelected = selectOrder !== -1;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleManualSelect(id)}
                  className={`relative aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all cursor-pointer text-left ${
                    isSelected
                      ? 'border-[#002060] ring-2 ring-[#002060]/25'
                      : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <img
                    src={photo.dataUrl}
                    alt={photo.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {isSelected && (
                    <span className="absolute top-1.5 left-1.5 bg-[#002060] text-white text-[11px] font-medium px-2 py-0.5 rounded">
                      {selectOrder === 0 ? 'ก่อนปรับปรุง' : 'หลังปรับปรุง'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
