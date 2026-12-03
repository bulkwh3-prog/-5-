export type ImageFitMode = 'cover' | 'contain';

export interface PhotoItem {
  dataUrl: string;
  rotation: 0 | 90 | 180 | 270;
  fit: ImageFitMode;
  capturedAt?: string;
}

export interface FiveSReport {
  id: string;
  pillar: string;
  area: string;
  improvement: string;
  benefit: string;
  dateIso: string;
  autoDate: boolean;
  gpsCoords?: string;
  logoText: string;
  customLogoUrl?: string;
  docCode: string;
  effectiveDate: string;
  beforePhoto: PhotoItem | null;
  afterPhoto: PhotoItem | null;
  stampPhotoMeta: boolean;
  createdAt: string;
  updatedAt: string;
}

export const FIVE_S_PILLARS = [
  { value: 'สะสาง', label: 'สะสาง (Seiri)' },
  { value: 'สะดวก', label: 'สะดวก (Seiton)' },
  { value: 'สะอาด', label: 'สะอาด (Seiso)' },
  { value: 'สุขลักษณะ', label: 'สุขลักษณะ (Seiketsu)' },
  { value: 'สร้างนิสัย', label: 'สร้างนิสัย (Shitsuke)' },
] as const;

export const AREA_PRESETS = [
  'คลังวัตถุดิบ',
  'คลังสินค้าสำเร็จรูป',
  'พื้นที่ WH4',
  'พื้นที่ WH3',
  'ไลน์การผลิต',
  'จุดพักสินค้า / Loading',
  'สำนักงานคลังสินค้า',
];

export const BENEFIT_PRESETS = [
  'พื้นที่ในการทำงานสะอาด เป็นระเบียบเรียบร้อย',
  'ลดความเสี่ยงอุบัติเหตุและเพิ่มความปลอดภัยในการปฏิบัติงาน',
  'ค้นหาอุปกรณ์และวัตถุดิบได้สะดวก รวดเร็วขึ้น',
  'ป้องกันฝุ่นละอองและการปนเปื้อนในพื้นที่จัดเก็บ',
];
