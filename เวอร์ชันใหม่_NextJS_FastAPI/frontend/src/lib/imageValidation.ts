/**
 * ตรวจสอบความถูกต้องของไฟล์ภาพจริงด้วยนามสกุล, MIME Type, Magic Bytes (ส่วนหัวไฟล์ไบนารี)
 * และการถอดรหัสภาพจริง เพื่อป้องกันไฟล์ปลอมแปลงนามสกุล (เช่น .exe หรือ .txt เปลี่ยนชื่อเป็น .jpg)
 */

export type AllowedImageFormat = 'JPEG' | 'PNG' | 'WEBP';

export interface ImageValidationOptions {
  allowedFormats?: AllowedImageFormat[];
  maxSizeMb?: number;
}

export interface ImageValidationResult {
  valid: boolean;
  dataUrl?: string;
  detectedFormat?: AllowedImageFormat;
  error?: string;
}

const FORMAT_LABELS: Record<AllowedImageFormat, { mime: string; exts: string[]; label: string }> = {
  JPEG: { mime: 'image/jpeg', exts: ['.jpg', '.jpeg'], label: 'JPG/JPEG' },
  PNG: { mime: 'image/png', exts: ['.png'], label: 'PNG' },
  WEBP: { mime: 'image/webp', exts: ['.webp'], label: 'WebP' },
};

function detectMagicFormat(bytes: Uint8Array): AllowedImageFormat | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'JPEG';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'PNG';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'WEBP';
  }
  return null;
}

export async function validateAndReadImageFile(
  file: File,
  options: ImageValidationOptions = {}
): Promise<ImageValidationResult> {
  const allowedFormats: AllowedImageFormat[] = options.allowedFormats ?? ['JPEG', 'PNG', 'WEBP'];
  const maxSizeMb = options.maxSizeMb ?? 5;
  const maxBytes = maxSizeMb * 1024 * 1024;

  const allowedLabels = allowedFormats.map((f) => FORMAT_LABELS[f].label).join(', ');
  const allowedMimes = new Set(allowedFormats.map((f) => FORMAT_LABELS[f].mime));
  const allowedExts = allowedFormats.flatMap((f) => FORMAT_LABELS[f].exts);

  if (file.size === 0) {
    return { valid: false, error: 'ไฟล์ภาพว่างเปล่า กรุณาเลือกไฟล์ใหม่' };
  }
  if (file.size > maxBytes) {
    return { valid: false, error: `ขนาดไฟล์เกิน ${maxSizeMb} MB กรุณาย่อขนาดภาพก่อนอัปโหลด` };
  }

  const lowerName = file.name.toLowerCase();
  if (!allowedExts.some((ext) => lowerName.endsWith(ext))) {
    return { valid: false, error: `นามสกุลไฟล์ไม่ตรงตามที่กำหนด (อนุญาตเฉพาะ ${allowedLabels})` };
  }

  if (file.type && !allowedMimes.has(file.type.toLowerCase())) {
    return { valid: false, error: `ประเภทไฟล์ภาพไม่รองรับ (อนุญาตเฉพาะ ${allowedLabels})` };
  }

  // 1) ตรวจสอบ Magic Bytes จริงจากหัวไฟล์ 16 ไบต์แรก
  const headerBuffer = await file.slice(0, 16).arrayBuffer();
  const headerBytes = new Uint8Array(headerBuffer);
  const detected = detectMagicFormat(headerBytes);

  if (!detected || !allowedFormats.includes(detected)) {
    return {
      valid: false,
      error: `ไฟล์นี้ไม่ใช่ไฟล์ภาพจริงตามประเภทที่กำหนด (${allowedLabels}) หรือไฟล์ถูกเปลี่ยนนามสกุลมา`,
    };
  }

  // 2) อ่านเป็น Data URL และตรวจว่าเบราว์เซอร์ถอดรหัสภาพได้จริง (naturalWidth > 0)
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(file);
  }).catch(() => '');

  if (!dataUrl) {
    return { valid: false, error: 'ไม่สามารถอ่านข้อมูลไฟล์ภาพได้' };
  }

  const decodedOk = await new Promise<boolean>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
    img.onerror = () => resolve(false);
    img.src = dataUrl;
  });

  if (!decodedOk) {
    return { valid: false, error: 'ไฟล์ภาพเสียหายหรือไม่สามารถแสดงผลเป็นรูปภาพจริงได้' };
  }

  return { valid: true, dataUrl, detectedFormat: detected };
}
