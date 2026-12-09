import type { FiveSReport } from '../types/report';

const DB_NAME = 'five_s_cleaning_reports_db';
const DB_VERSION = 1;
const STORE_NAME = 'reports';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('เบราว์เซอร์ไม่รองรับการบันทึกข้อมูลในเครื่อง'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('ไม่สามารถเปิดฐานข้อมูลได้'));
  });
}

export async function listReports(): Promise<FiveSReport[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result as FiveSReport[]) || [];
      items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error('ไม่สามารถโหลดรายการรายงานได้'));
  });
}

export async function saveReport(report: FiveSReport): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(report);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('ไม่สามารถบันทึกรายงานได้'));
  });
}

export async function deleteReport(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('ไม่สามารถลบรายงานได้'));
  });
}

export async function clearAllReports(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('ไม่สามารถล้างรายการทั้งหมดได้'));
  });
}
