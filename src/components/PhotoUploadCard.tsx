import React, { useRef, useState } from 'react';
import {
  Camera,
  Maximize2,
  Minimize2,
  RotateCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { PhotoItem } from '../types/report';
import { processUploadedImage } from '../utils/imageUtils';

interface PhotoUploadCardProps {
  label: string;
  photo: PhotoItem | null;
  onChange: (photo: PhotoItem | null) => void;
  onError?: (message: string) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export const PhotoUploadCard: React.FC<PhotoUploadCardProps> = ({
  label,
  photo,
  onChange,
  onError,
  inputRef,
}) => {
  const internalFileRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const fileRef = inputRef ?? internalFileRef;

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError?.('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WEBP) เท่านั้น');
      return;
    }
    setIsProcessing(true);
    try {
      const dataUrl = await processUploadedImage(file, 1600);
      onChange({
        dataUrl,
        rotation: 0,
        fit: photo?.fit ?? 'cover',
        capturedAt: new Date().toISOString(),
      });
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'ไม่สามารถประมวลผลรูปภาพได้');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const handleRotate = () => {
    if (!photo) return;
    const next = ((photo.rotation + 90) % 360) as 0 | 90 | 180 | 270;
    onChange({ ...photo, rotation: next });
  };

  const handleToggleFit = () => {
    if (!photo) return;
    onChange({
      ...photo,
      fit: photo.fit === 'cover' ? 'contain' : 'cover',
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-800">{label}</span>
        {photo && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleRotate}
              title="หมุนรูป 90 องศา"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleToggleFit}
              title={photo.fit === 'cover' ? 'แสดงเต็มภาพ (ไม่ครอป)' : 'ขยายเต็มกรอบ'}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer"
            >
              {photo.fit === 'cover' ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              title="ลบรูปภาพ"
              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Hidden inputs */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleFileInput}
        className="hidden"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileInput}
        className="hidden"
      />

      {!photo ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`aspect-[4/3] rounded-lg border border-dashed flex flex-col items-center justify-center p-3 text-center transition-colors ${
            isDragging
              ? 'border-[#002060] bg-blue-50/50'
              : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
          }`}
        >
          {isProcessing ? (
            <span className="text-xs text-slate-500">กำลังเตรียมรูปภาพ...</span>
          ) : (
            <div className="flex flex-col items-center gap-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#002060] hover:bg-[#00184a] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  เลือกรูป
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" />
                  ถ่ายรูป
                </button>
              </div>
              <span className="text-xs text-slate-400">
                หรือลากไฟล์รูปภาพมาวางที่นี่
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="relative aspect-[4/3] rounded-lg border border-slate-200 bg-slate-100 overflow-hidden group">
          <img
            src={photo.dataUrl}
            alt={label}
            referrerPolicy="no-referrer"
            style={{ transform: `rotate(${photo.rotation}deg)` }}
            className={`w-full h-full ${
              photo.fit === 'cover' ? 'object-cover' : 'object-contain'
            }`}
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/40 to-transparent p-2 flex items-center justify-between">
            <span className="text-[11px] text-white/90">
              {photo.fit === 'cover' ? 'เต็มกรอบ' : 'เต็มภาพ'}
            </span>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="text-[11px] font-medium text-white underline underline-offset-2 hover:text-blue-200 cursor-pointer whitespace-nowrap"
            >
              เปลี่ยนรูป
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
