import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FilePlus2,
  FileSpreadsheet,
  Loader2,
  Printer,
  RotateCcw,
  Save,
  AlertCircle,
} from 'lucide-react';
import type { FiveSReport } from './types/report';
import { getTodayIsoDate } from './utils/dateUtils';
import { downloadAllReportsPng, downloadReportPng } from './utils/exportPng';
import { downloadReportsPptx } from './utils/exportPptx';
import {
  clearAllReports,
  deleteReport,
  listReports,
  saveReport,
} from './utils/storage';
import { ReportSlidePreview } from './components/ReportSlidePreview';
import { ReportFormPanel } from './components/ReportFormPanel';
import { ReportArchiveView } from './components/ReportArchiveView';
import { AiPhotoMatcherView } from './components/AiPhotoMatcherView';

function createDefaultReport(): FiveSReport {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `r-${Date.now()}`,
    pillar: 'สะอาด',
    area: 'คลังวัตถุดิบ',
    improvement: 'ทำความสะอาดพื้นที่WH4',
    benefit: 'พื้นที่ในการทำงานสะอาด เป็นระเบียบเรียบร้อย',
    dateIso: getTodayIsoDate(),
    autoDate: true,
    logoText: 'PCG',
    docCode: 'F-5S-SDT-02 Rev.00',
    effectiveDate: '20/07/2567',
    beforePhoto: null,
    afterPhoto: null,
    stampPhotoMeta: false,
    createdAt: now,
    updatedAt: now,
  };
}

type ActiveTab = 'editor' | 'ai-match' | 'archive';

interface ToastState {
  message: string;
  type: 'success' | 'error';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('editor');
  const [report, setReport] = useState<FiveSReport>(() => createDefaultReport());
  const [savedReports, setSavedReports] = useState<FiveSReport[]>([]);
  const [isLoadingArchive, setIsLoadingArchive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isExportingPptx, setIsExportingPptx] = useState(false);
  const [printBatch, setPrintBatch] = useState<FiveSReport[] | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const beforeInputRef = useRef<HTMLInputElement | null>(null);
  const afterInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      setToast({ message, type });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3200);
    },
    []
  );

  const loadArchive = useCallback(async () => {
    setIsLoadingArchive(true);
    try {
      const items = await listReports();
      setSavedReports(items);
    } catch {
      notify('ไม่สามารถโหลดคลังรายงานจากอุปกรณ์ได้', 'error');
    } finally {
      setIsLoadingArchive(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadArchive();
  }, [loadArchive]);

  // Clear print batch after print dialog closes
  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintBatch(null);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const handleSaveCurrent = async () => {
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const toSave: FiveSReport = {
        ...report,
        updatedAt: now,
      };
      await saveReport(toSave);
      setReport(toSave);
      await loadArchive();
      notify('บันทึกรายงานลงในคลังเรียบร้อยแล้ว');
    } catch {
      notify('บันทึกรายงานไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveBatchReports = async (items: FiveSReport[]) => {
    try {
      for (const item of items) {
        await saveReport({
          ...item,
          updatedAt: new Date().toISOString(),
        });
      }
      await loadArchive();
      notify(
        items.length > 1
          ? `บันทึกรายงาน ${items.length} รายการลงคลังเรียบร้อยแล้ว`
          : 'บันทึกรายงานลงคลังเรียบร้อยแล้ว'
      );
    } catch {
      notify('ไม่สามารถบันทึกรายงานลงคลังได้', 'error');
    }
  };

  const handleCreateNew = () => {
    setReport(createDefaultReport());
    setActiveTab('editor');
    notify('เริ่มสร้างแบบฟอร์มรายงาน 5ส ฉบับใหม่แล้ว');
  };

  const handleResetPhotosAndText = () => {
    setReport((prev) => ({
      ...createDefaultReport(),
      logoText: prev.logoText,
      customLogoUrl: prev.customLogoUrl,
      docCode: prev.docCode,
      effectiveDate: prev.effectiveDate,
    }));
  };

  const handleDownloadPng = async (target: FiveSReport = report) => {
    setIsExportingPng(true);
    try {
      await downloadReportPng(target);
      notify('ดาวน์โหลดไฟล์รูปภาพ PNG เรียบร้อยแล้ว');
    } catch {
      notify('ไม่สามารถสร้างไฟล์รูปภาพได้', 'error');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleDownloadAllPng = async (
    targets: FiveSReport[],
    onProgress?: (current: number, total: number) => void
  ) => {
    if (targets.length === 0) return;
    setIsExportingPng(true);
    try {
      await downloadAllReportsPng(targets, onProgress);
      notify(
        targets.length > 1
          ? `บันทึกรูปภาพ PNG ครบทั้งหมด ${targets.length} รูปเรียบร้อยแล้ว`
          : 'ดาวน์โหลดไฟล์รูปภาพ PNG เรียบร้อยแล้ว'
      );
    } catch {
      notify('ไม่สามารถบันทึกไฟล์รูปภาพ PNG ทั้งหมดได้', 'error');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleDownloadPptx = async (targets: FiveSReport[] = [report]) => {
    setIsExportingPptx(true);
    try {
      await downloadReportsPptx(targets);
      notify(
        targets.length > 1
          ? `ส่งออก PowerPoint รวม ${targets.length} สไลด์เรียบร้อยแล้ว`
          : 'ดาวน์โหลดไฟล์ PowerPoint (.pptx) เรียบร้อยแล้ว'
      );
    } catch {
      notify('ไม่สามารถสร้างไฟล์ PowerPoint ได้', 'error');
    } finally {
      setIsExportingPptx(false);
    }
  };

  const handlePrintSlides = (targets: FiveSReport[]) => {
    setPrintBatch(targets);
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const handleEditFromArchive = (selected: FiveSReport) => {
    setReport(selected);
    setActiveTab('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteFromArchive = async (id: string) => {
    try {
      await deleteReport(id);
      setSavedReports((prev) => prev.filter((item) => item.id !== id));
      notify('ลบรายงานออกจากคลังแล้ว');
    } catch {
      notify('ไม่สามารถลบรายงานได้', 'error');
    }
  };

  const handleClearAllArchive = async () => {
    try {
      await clearAllReports();
      setSavedReports([]);
      notify('ล้างรายการทั้งหมดออกจากคลังเรียบร้อยแล้ว');
    } catch {
      notify('ไม่สามารถล้างรายการทั้งหมดได้', 'error');
    }
  };

  const slidesToPrint = printBatch ?? [report];
  const isAlreadySaved = savedReports.some((r) => r.id === report.id);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('editor')}
            className="text-base sm:text-lg font-bold tracking-tight text-[#002060] whitespace-nowrap shrink-0 cursor-pointer"
          >
            ระบบบันทึกรายงาน 5ส
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'editor'
                  ? 'text-[#002060] border-[#002060]'
                  : 'text-slate-600 border-transparent hover:text-slate-900'
              }`}
            >
              สร้างรายงาน
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ai-match')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'ai-match'
                  ? 'text-[#002060] border-[#002060]'
                  : 'text-slate-600 border-transparent hover:text-slate-900'
              }`}
            >
              จัดคู่รูปด้วย AI
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('archive')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 tabular-nums ${
                activeTab === 'archive'
                  ? 'text-[#002060] border-[#002060]'
                  : 'text-slate-600 border-transparent hover:text-slate-900'
              }`}
            >
              คลังรายงาน ({savedReports.length})
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            {activeTab === 'editor' ? (
              <button
                type="button"
                onClick={() => void handleSaveCurrent()}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#002060] hover:bg-[#00184a] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {isAlreadySaved ? 'อัปเดตบันทึก' : 'บันทึกรายงาน'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCreateNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#002060] hover:bg-[#00184a] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-4 h-4" />
                สร้างรายงานใหม่
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Toast Feedback */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50">
          <div
            role="status"
            className={`flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-lg border text-sm font-medium ${
              toast.type === 'error'
                ? 'bg-red-50 text-red-900 border-red-200'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <main className="no-print flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'editor' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left Panel: Form Controls */}
            <div className="xl:col-span-5 2xl:col-span-4 order-2 xl:order-1">
              <ReportFormPanel
                report={report}
                onChange={setReport}
                onNotify={notify}
                beforeInputRef={beforeInputRef}
                afterInputRef={afterInputRef}
                onSwitchToAiMatch={() => setActiveTab('ai-match')}
              />
            </div>

            {/* Right Panel: Focal Anchor Live Slide Preview & Export Actions */}
            <div className="xl:col-span-7 2xl:col-span-8 order-1 xl:order-2 xl:sticky xl:top-20 space-y-4">
              {/* Preview Workspace Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-semibold text-slate-900">
                    ตัวอย่างแบบฟอร์มรายงาน 5ส
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    รูปแบบ {report.docCode} · สัดส่วนสไลด์ 16:9 · คลิกที่กรอบรูปเพื่อเพิ่มหรือเปลี่ยนภาพได้ทันที
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadPng(report)}
                    disabled={isExportingPng}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#002060] hover:bg-[#00184a] rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {isExportingPng ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    บันทึกรูปภาพ (PNG)
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDownloadPptx([report])}
                    disabled={isExportingPptx}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {isExportingPptx ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#002060]" />
                    )}
                    ส่งออก PowerPoint (.pptx)
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePrintSlides([report])}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-600" />
                    พิมพ์ / PDF
                  </button>

                  <button
                    type="button"
                    onClick={handleResetPhotosAndText}
                    title="ล้างข้อมูลเพื่อเริ่มฉบับใหม่"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    เริ่มใหม่
                  </button>
                </div>
              </div>

              {/* Drafting Canvas Holding the Exact 16:9 Slide */}
              <div className="bg-slate-200/75 border border-slate-300/80 rounded-xl p-3 sm:p-5 lg:p-6">
                <div className="shadow-[0_6px_28px_rgba(15,23,42,0.12)] border border-slate-300 bg-white">
                  <ReportSlidePreview
                    report={report}
                    interactive
                    onSelectPhotoSlot={(slot) => {
                      if (slot === 'before') {
                        beforeInputRef.current?.click();
                      } else {
                        afterInputRef.current?.click();
                      }
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Keep AI Matcher mounted so matched results persist when jumping into Editor */}
        <div className={activeTab === 'ai-match' ? 'block' : 'hidden'}>
          <AiPhotoMatcherView
            templateMeta={{
              logoText: report.logoText,
              customLogoUrl: report.customLogoUrl,
              docCode: report.docCode,
              effectiveDate: report.effectiveDate,
              stampPhotoMeta: report.stampPhotoMeta,
            }}
            onOpenInEditor={(selected) => {
              setReport(selected);
              setActiveTab('editor');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSaveReports={handleSaveBatchReports}
            onDownloadAllPng={handleDownloadAllPng}
            onDownloadPptx={handleDownloadPptx}
            onPrintBatch={handlePrintSlides}
            onNotify={notify}
          />
        </div>

        {activeTab === 'archive' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-xl font-semibold text-slate-900">
                คลังรายงาน 5ส ที่บันทึกไว้
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                ข้อมูลและรูปถ่ายทั้งหมดจัดเก็บในเครื่องของคุณ สามารถเรียกดู แก้ไข หรือรวมหลายรายการเป็นไฟล์ PowerPoint ชุดเดียวได้
              </p>
            </div>
            <ReportArchiveView
              reports={savedReports}
              isLoading={isLoadingArchive}
              onEdit={handleEditFromArchive}
              onCreateNew={handleCreateNew}
              onDelete={handleDeleteFromArchive}
              onClearAll={handleClearAllArchive}
              onDownloadPng={handleDownloadPng}
              onDownloadAllPng={handleDownloadAllPng}
              onDownloadPptx={handleDownloadPptx}
              onPrintBatch={handlePrintSlides}
            />
          </div>
        )}
      </main>

      {/* Dedicated Print / PDF Output Layer */}
      <div className="hidden print-only">
        {slidesToPrint.map((item) => (
          <div key={item.id} className="print-slide-page">
            <ReportSlidePreview report={item} interactive={false} />
          </div>
        ))}
      </div>
    </div>
  );
}
