import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  FileSpreadsheet,
  FolderOpen,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import { FIVE_S_PILLARS, type FiveSReport } from '../types/report';
import { formatCompactThaiDate } from '../utils/dateUtils';
import { ReportSlidePreview } from './ReportSlidePreview';

interface ReportArchiveViewProps {
  reports: FiveSReport[];
  isLoading: boolean;
  onEdit: (report: FiveSReport) => void;
  onCreateNew: () => void;
  onDelete: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
  onDownloadPng: (report: FiveSReport) => Promise<void>;
  onDownloadAllPng: (
    reports: FiveSReport[],
    onProgress?: (current: number, total: number) => void
  ) => Promise<void>;
  onDownloadPptx: (reports: FiveSReport[]) => Promise<void>;
  onPrintBatch: (reports: FiveSReport[]) => void;
}

export const ReportArchiveView: React.FC<ReportArchiveViewProps> = ({
  reports,
  isLoading,
  onEdit,
  onCreateNew,
  onDelete,
  onClearAll,
  onDownloadPng,
  onDownloadAllPng,
  onDownloadPptx,
  onPrintBatch,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [pillarFilter, setPillarFilter] = useState<string>('ทั้งหมด');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pngProgress, setPngProgress] = useState<string | null>(null);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((item) => {
      const matchesPillar =
        pillarFilter === 'ทั้งหมด' || item.pillar.trim() === pillarFilter;
      if (!matchesPillar) return false;
      if (!q) return true;
      return (
        item.area.toLowerCase().includes(q) ||
        item.improvement.toLowerCase().includes(q) ||
        item.benefit.toLowerCase().includes(q) ||
        formatCompactThaiDate(item.dateIso).includes(q)
      );
    });
  }, [reports, searchQuery, pillarFilter]);

  const handleSinglePng = async (report: FiveSReport) => {
    setBusyId(report.id);
    try {
      await onDownloadPng(report);
    } finally {
      setBusyId(null);
    }
  };

  const handleBatchPptx = async () => {
    if (filteredReports.length === 0) return;
    setBusyId('batch');
    try {
      await onDownloadPptx(filteredReports);
    } finally {
      setBusyId(null);
    }
  };

  const handleBatchPng = async () => {
    if (filteredReports.length === 0) return;
    setBusyId('batch-png');
    setPngProgress(`0/${filteredReports.length}`);
    try {
      await onDownloadAllPng(filteredReports, (current, total) => {
        setPngProgress(`${current}/${total}`);
      });
    } finally {
      setBusyId(null);
      setPngProgress(null);
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 animate-pulse"
          >
            <div className="aspect-[16/9] bg-slate-100 rounded-md" />
            <div className="h-4 w-2/3 bg-slate-100 rounded" />
            <div className="h-3 w-1/2 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filter & Batch Export Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาพื้นที่, การปรับปรุง หรือวันที่..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#002060]/20 focus:border-[#002060]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {['ทั้งหมด', ...FIVE_S_PILLARS.map((p) => p.value)].map((tab) => {
              const active = pillarFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setPillarFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>

        {reports.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {filteredReports.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleBatchPng}
                  disabled={busyId === 'batch-png'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#002060] hover:bg-[#00184a] rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 tabular-nums"
                >
                  {busyId === 'batch-png' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {busyId === 'batch-png'
                    ? `กำลังบันทึก PNG (${pngProgress})`
                    : `บันทึก PNG ทุกรูป (${filteredReports.length})`}
                </button>
                <button
                  type="button"
                  onClick={handleBatchPptx}
                  disabled={busyId === 'batch'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 tabular-nums"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#002060]" />
                  รวมเป็น PowerPoint ({filteredReports.length})
                </button>
                <button
                  type="button"
                  onClick={() => onPrintBatch(filteredReports)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-4 h-4 text-slate-600" />
                  พิมพ์ทั้งหมด
                </button>
              </>
            )}

            {confirmClearAll ? (
              <div className="inline-flex items-center gap-1.5 pl-2 border-l border-slate-200">
                <button
                  type="button"
                  disabled={busyId === 'clear-all'}
                  onClick={async () => {
                    setBusyId('clear-all');
                    try {
                      await onClearAll();
                      setConfirmClearAll(false);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 tabular-nums"
                >
                  {busyId === 'clear-all' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  ยืนยันล้างทั้งหมด ({reports.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  ยกเลิก
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4 text-red-600" />
                ล้างรายการทั้งหมด
              </button>
            )}
          </div>
        )}
      </div>

      {/* Empty State */}
      {reports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-16 px-6 text-center max-w-xl mx-auto">
          <FolderOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900">
            ยังไม่มีรายงาน 5ส ที่บันทึกไว้
          </h3>
          <p className="text-sm text-slate-500 mt-1.5">
            บันทึกรายงานพร้อมรูปถ่ายก่อนและหลังการทำความสะอาดเพื่อเก็บประวัติและส่งออกรวมเป็นชุดสไลด์ได้ทุกเมื่อ
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#002060] hover:bg-[#00184a] rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            สร้างรายงาน 5ส ฉบับแรก
          </button>
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center">
          <p className="text-sm text-slate-600">
            ไม่พบรายงานที่ตรงกับเงื่อนไขการค้นหา
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setPillarFilter('ทั้งหมด');
            }}
            className="mt-3 text-xs font-medium text-[#002060] hover:underline cursor-pointer"
          >
            ล้างตัวกรองทั้งหมด
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredReports.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              {/* Crisp Slide Thumbnail */}
              <div
                onClick={() => onEdit(item)}
                className="p-3 bg-slate-100/80 border-b border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors"
              >
                <div className="shadow-xs border border-slate-200 bg-white">
                  <ReportSlidePreview report={item} />
                </div>
              </div>

              {/* Clean Unboxed Metadata */}
              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 truncate">
                    {item.area || 'ไม่ระบุพื้นที่'}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                    {item.improvement || 'ไม่ได้ระบุรายละเอียดการปรับปรุง'}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-2.5 tabular-nums">
                    <span>5ส. {item.pillar || 'สะอาด'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatCompactThaiDate(item.dateIso)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {[item.beforePhoto, item.afterPhoto].filter(Boolean).length}/2 รูป
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#002060] hover:text-blue-900 cursor-pointer whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    เปิดแก้ไข
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleSinglePng(item)}
                      disabled={busyId === item.id}
                      title="ดาวน์โหลดรูปภาพ PNG"
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDownloadPptx([item])}
                      title="ดาวน์โหลด PowerPoint"
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      PPTX
                    </button>

                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1 ml-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDelete(item.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer whitespace-nowrap"
                        >
                          ยืนยันลบ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        title="ลบรายงาน"
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
