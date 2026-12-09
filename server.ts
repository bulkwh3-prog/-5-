import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGES = 20;

interface IncomingPhoto {
  index: number;
  mimeType: string;
  data: string;
}

interface MatchedPairResult {
  beforeIndex: number;
  afterIndex: number;
  pillar: string;
  area: string;
  improvement: string;
  benefit: string;
  reason: string;
}

interface MatchApiResponse {
  pairs: MatchedPairResult[];
  unmatchedIndices: number[];
  unmatchedReason?: string;
}

function createAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'ไม่พบ GEMINI_API_KEY ในระบบ กรุณาตรวจสอบการตั้งค่าคีย์ในแผง Settings > Secrets'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.DEFAULT_APP_PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/match-photos', async (req, res) => {
    try {
      const body = req.body as {
        images?: IncomingPhoto[];
        defaultArea?: string;
      };

      if (!body || !Array.isArray(body.images)) {
        res.status(400).json({ error: 'รูปแบบข้อมูลรูปภาพไม่ถูกต้อง' });
        return;
      }

      if (body.images.length < 2) {
        res
          .status(400)
          .json({ error: 'กรุณาอัปโหลดอย่างน้อย 2 รูปภาพเพื่อให้ AI จับคู่ก่อน-หลัง' });
        return;
      }

      if (body.images.length > MAX_IMAGES) {
        res.status(400).json({
          error: `รองรับสูงสุด ${MAX_IMAGES} รูปภาพต่อการวิเคราะห์ 1 ครั้ง`,
        });
        return;
      }

      const normalizedImages: IncomingPhoto[] = [];
      for (let i = 0; i < body.images.length; i++) {
        const item = body.images[i];
        if (
          !item ||
          typeof item.data !== 'string' ||
          item.data.length === 0 ||
          typeof item.mimeType !== 'string' ||
          !ALLOWED_MIME_TYPES.has(item.mimeType)
        ) {
          res
            .status(400)
            .json({ error: `รูปภาพลำดับที่ ${i + 1} มีรูปแบบไฟล์ไม่รองรับ` });
          return;
        }
        normalizedImages.push({
          index: i,
          mimeType: item.mimeType,
          data: item.data,
        });
      }

      const defaultArea =
        typeof body.defaultArea === 'string' ? body.defaultArea.trim() : '';

      const ai = createAiClient();

      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];

      parts.push({
        text: `คุณเป็นผู้เชี่ยวชาญด้านกิจกรรม 5ส (สะสาง สะดวก สะอาด สุขลักษณะ สร้างนิสัย) ในโรงงานและคลังสินค้า
ผู้ใช้ได้อัปโหลดรูปภาพทั้งหมด ${normalizedImages.length} รูป (หมายเลข 0 ถึง ${normalizedImages.length - 1}) แบบคละกัน
งานของคุณคือ:
1. วิเคราะห์สถานที่ มุมกล้อง วัตถุ ผนัง พื้น ชั้นวาง หรือจุดสังเกตในทุกรูป เพื่อจับคู่รูปที่ถ่ายจาก "พื้นที่หรือจุดเดียวกัน" เข้าด้วยกันเป็นคู่ (1 คู่ = 2 รูป)
2. ในแต่ละคู่ ให้ตัดสินใจอย่างแม่นยำว่ารูปหมายเลขใดคือ "ก่อนปรับปรุง" (beforeIndex: รกกว่า สกปรก มีฝุ่น ขยะ วางของไม่เป็นระเบียบ หรือยังไม่ทำความสะอาด) และรูปหมายเลขใดคือ "หลังปรับปรุง" (afterIndex: สะอาดกว่า เรียบร้อยกว่า จัดวางเป็นระเบียบ หรือทำความสะอาดเสร็จแล้ว)
3. แต่ละรูปสามารถใช้ได้เพียง 1 คู่เท่านั้น ห้ามใช้หมายเลขรูปซ้ำกัน หากรูปใดไม่มีคู่ที่ตรงกับสถานที่เดียวกัน ให้ใส่หมายเลขไว้ใน unmatchedIndices
4. สำหรับแต่ละคู่ ให้ช่วยร่างข้อความภาษาไทยสั้น กระชับ สุภาพ แบบเอกสารโรงงาน 5ส:
   - pillar: เลือก 1 คำจาก "สะสาง", "สะดวก", "สะอาด", "สุขลักษณะ", "สร้างนิสัย" (ส่วนใหญ่หากเป็นการทำความสะอาดให้เลือก "สะอาด")
   - area: ระบุชื่อพื้นที่/จุดที่ทำ ${defaultArea ? `(ถ้าเหมาะสมให้ใช้หรือต่อยอดจากพื้นที่เริ่มต้น: "${defaultArea}")` : '(เช่น คลังวัตถุดิบ, บริเวณชั้นวางสินค้า, พื้นทางเดิน)'}
   - improvement: ระบุสิ่งที่ทำสั้นๆ กระชับ (เช่น ทำความสะอาดพื้นและจัดเรียงพาเลทให้เป็นระเบียบ)
   - benefit: ระบุประโยชน์ที่ได้รับสั้นๆ (เช่น พื้นที่ในการทำงานสะอาด เป็นระเบียบเรียบร้อย ปลอดภัย)
   - reason: อธิบายเหตุผลภาษาไทยสั้นๆ 1 ประโยคว่าทำไม 2 รูปนี้คู่กันและรูปไหนก่อน-หลัง`,
      });

      for (const img of normalizedImages) {
        parts.push({ text: `รูปภาพหมายเลข ${img.index}:` });
        parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.data,
          },
        });
      }

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          pairs: {
            type: Type.ARRAY,
            description: 'รายการคู่รูปภาพก่อน-หลังปรับปรุงที่จับคู่ได้',
            items: {
              type: Type.OBJECT,
              properties: {
                beforeIndex: {
                  type: Type.INTEGER,
                  description: 'หมายเลขรูปภาพก่อนปรับปรุง (0-based)',
                },
                afterIndex: {
                  type: Type.INTEGER,
                  description: 'หมายเลขรูปภาพหลังปรับปรุง (0-based)',
                },
                pillar: {
                  type: Type.STRING,
                  description:
                    'หัวข้อ 5ส เช่น สะสาง, สะดวก, สะอาด, สุขลักษณะ, สร้างนิสัย',
                },
                area: {
                  type: Type.STRING,
                  description: 'ชื่อพื้นที่หรือจุดที่ดำเนินการ',
                },
                improvement: {
                  type: Type.STRING,
                  description: 'รายละเอียดการปรับปรุง/ทำความสะอาดสั้นๆ',
                },
                benefit: {
                  type: Type.STRING,
                  description: 'ประโยชน์ที่ได้รับจากการปรับปรุง',
                },
                reason: {
                  type: Type.STRING,
                  description: 'เหตุผลสั้นๆ ที่จับคู่สองรูปนี้และแยกก่อน-หลัง',
                },
              },
              required: [
                'beforeIndex',
                'afterIndex',
                'pillar',
                'area',
                'improvement',
                'benefit',
                'reason',
              ],
            },
          },
          unmatchedIndices: {
            type: Type.ARRAY,
            description: 'หมายเลขรูปภาพที่ไม่สามารถจับคู่ได้',
            items: {
              type: Type.INTEGER,
            },
          },
          unmatchedReason: {
            type: Type.STRING,
            description: 'หมายเหตุสั้นๆ สำหรับรูปที่จับคู่ไม่ได้ (ถ้ามี)',
          },
        },
        required: ['pairs', 'unmatchedIndices'],
      };

      const attempts: Array<{ model: string; useLowThinking: boolean }> = [
        { model: 'gemini-4-hydrogen', useLowThinking: true },
        { model: 'gemini-4-hydrogen', useLowThinking: true },
        { model: 'gemini-3.1-flash-lite', useLowThinking: false },
      ];

      let response;
      let lastError: unknown = null;

      for (let i = 0; i < attempts.length; i++) {
        const current = attempts[i];
        try {
          response = await ai.models.generateContent({
            model: current.model,
            contents: { parts },
            config: {
              ...(current.useLowThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema,
            },
          });
          lastError = null;
          break;
        } catch (err: unknown) {
          lastError = err;
          const e = err as { status?: number; message?: string };
          const msg = String(e?.message || '');
          const isRetryable =
            e?.status === 503 ||
            e?.status === 500 ||
            e?.status === 429 ||
            msg.includes('UNAVAILABLE') ||
            msg.includes('high demand') ||
            msg.includes('overloaded');
          if (isRetryable && i < attempts.length - 1) {
            await new Promise((r) => setTimeout(r, 1200));
            continue;
          }
          throw err;
        }
      }

      if (lastError) {
        throw lastError;
      }

      const rawText = (response?.text ?? '').trim();
      if (!rawText) {
        res.status(500).json({
          error: 'AI ไม่ได้ส่งผลลัพธ์กลับมา กรุณาลองใหม่อีกครั้ง',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as MatchApiResponse;
      const usedIndices = new Set<number>();
      const validPairs: MatchedPairResult[] = [];
      const total = normalizedImages.length;

      if (Array.isArray(parsed.pairs)) {
        for (const p of parsed.pairs) {
          const b = Number(p.beforeIndex);
          const a = Number(p.afterIndex);
          if (
            Number.isInteger(b) &&
            Number.isInteger(a) &&
            b >= 0 &&
            b < total &&
            a >= 0 &&
            a < total &&
            b !== a &&
            !usedIndices.has(b) &&
            !usedIndices.has(a)
          ) {
            usedIndices.add(b);
            usedIndices.add(a);
            validPairs.push({
              beforeIndex: b,
              afterIndex: a,
              pillar:
                typeof p.pillar === 'string' && p.pillar.trim()
                  ? p.pillar.trim()
                  : 'สะอาด',
              area:
                typeof p.area === 'string' && p.area.trim()
                  ? p.area.trim()
                  : defaultArea || 'คลังวัตถุดิบ',
              improvement:
                typeof p.improvement === 'string' ? p.improvement.trim() : '',
              benefit:
                typeof p.benefit === 'string' && p.benefit.trim()
                  ? p.benefit.trim()
                  : 'พื้นที่ในการทำงานสะอาด เป็นระเบียบเรียบร้อย',
              reason: typeof p.reason === 'string' ? p.reason.trim() : '',
            });
          }
        }
      }

      const unmatchedIndices: number[] = [];
      for (let i = 0; i < total; i++) {
        if (!usedIndices.has(i)) {
          unmatchedIndices.push(i);
        }
      }

      res.json({
        pairs: validPairs,
        unmatchedIndices,
        unmatchedReason:
          typeof parsed.unmatchedReason === 'string'
            ? parsed.unmatchedReason.trim()
            : undefined,
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === 'number' ? errObj.status : 500;
      const rawMessage =
        error instanceof Error
          ? error.message
          : 'เกิดข้อผิดพลาดในการวิเคราะห์รูปภาพ';

      // Note: Avoid returning HTTP 403/502/503/504 because the reverse proxy
      // intercepts those status codes and replaces JSON with HTML error pages.
      if (
        status === 403 ||
        rawMessage.includes('PERMISSION_DENIED') ||
        rawMessage.includes('API_KEY_INVALID')
      ) {
        res.status(401).json({
          error:
            'API Key ไม่ถูกต้องหรือไม่มีสิทธิ์ใช้งาน กรุณาตรวจสอบใน Settings > Secrets',
        });
        return;
      }

      if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            'เกินโควต้าการใช้งาน AI ชั่วคราว กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
        });
        return;
      }

      if (
        status === 503 ||
        rawMessage.includes('UNAVAILABLE') ||
        rawMessage.includes('high demand')
      ) {
        res.status(500).json({
          error:
            'บริการ AI มีผู้ใช้งานหนาแน่นชั่วคราว กรุณารอสักครู่แล้วกดวิเคราะห์ใหม่อีกครั้ง',
        });
        return;
      }

      const safeStatus =
        status >= 400 &&
        status < 500 &&
        status !== 403
          ? status
          : 500;

      res.status(safeStatus).json({
        error: rawMessage,
      });
    }
  });

  // Never let unknown /api/* requests fall through to HTML SPA fallback
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'ไม่พบเส้นทาง API ที่ร้องขอ' });
  });

  // Ensure JSON parse / payload-too-large errors return JSON instead of Express HTML
  app.use(
    (
      err: { status?: number; type?: string; message?: string },
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api/')) {
        if (err?.type === 'entity.too.large' || err?.status === 413) {
          res.status(413).json({
            error: 'ขนาดรูปภาพรวมใหญ่เกินไป กรุณาลดจำนวนรูปต่อครั้งแล้วลองใหม่',
          });
          return;
        }
        res.status(err?.status || 500).json({
          error: err?.message || 'เกิดข้อผิดพลาดที่เซิร์ฟเวอร์',
        });
        return;
      }
      next(err);
    }
  );

  const distPath = path.resolve(__dirname, 'dist');
  const isDev =
    process.env.NODE_ENV === 'development' ||
    (process.env.NODE_ENV !== 'production' && !fs.existsSync(path.join(distPath, 'index.html')));

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

void startServer();
