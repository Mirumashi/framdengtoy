export interface ServiceRatingEntry {
  id: string;
  pinId: string;
  pinName: string;
  score: number; // 1-5
  comment: string;
  actorName: string;
  createdAt: string;
  isSeed?: boolean;
}

export interface SurveyResponseEntry {
  id: string;
  satisfaction: number; // 1-5
  favoriteFeature: string;
  suggestion: string;
  actorName: string;
  createdAt: string;
  isSeed?: boolean;
}

export const SERVICE_RATINGS_STORAGE_KEY = 'thunglom_service_ratings_v1';
export const SURVEY_RESPONSES_STORAGE_KEY = 'thunglom_survey_responses_v1';
export const FEEDBACK_UPDATED_EVENT = 'thunglom_feedback_updated';

export const SURVEY_FEATURE_OPTIONS = [
  'แผนที่แปลงนา',
  'บันทึกการทำนา',
  'แจ้งปัญหา',
  'กระดานชุมชน',
  'ราคาข้าวและอากาศ',
] as const;

const SEED_RATINGS: ServiceRatingEntry[] = [
  {
    id: 'seed-r1',
    pinId: 'pin-mill-01',
    pinName: 'โรงสีข้าวสหกรณ์บ้านทุ่งล้อม ม.9',
    score: 5,
    comment: 'ชั่งน้ำหนักตรงไปตรงมา ให้คำแนะนำความชื้นข้าวดี',
    actorName: 'ตัวอย่างข้อมูล',
    createdAt: '2026-12-10T09:15:00.000Z',
    isSeed: true,
  },
  {
    id: 'seed-r2',
    pinId: 'pin-tractor-01',
    pinName: 'รถไถคูโบต้า 50 แรงม้า (พี่หนาน ม.9)',
    score: 4,
    comment: 'มาตรงเวลา ไถดินเรียบดี',
    actorName: 'ตัวอย่างข้อมูล',
    createdAt: '2026-12-10T14:20:00.000Z',
    isSeed: true,
  },
  {
    id: 'seed-r3',
    pinId: 'pin-blower-01',
    pinName: 'รถดูดข้าวและเป่าทำความสะอาด (ลุงคำ ม.9)',
    score: 5,
    comment: 'สะอาด เมล็ดไม่แตกหัก ประหยัดแรงมาก',
    actorName: 'ตัวอย่างข้อมูล',
    createdAt: '2026-12-11T08:40:00.000Z',
    isSeed: true,
  },
];

const SEED_SURVEYS: SurveyResponseEntry[] = [
  {
    id: 'seed-s1',
    satisfaction: 5,
    favoriteFeature: 'แผนที่แปลงนา',
    suggestion: 'อยากให้ดูย้อนหลังสภาพอากาศช่วงเก็บเกี่ยวได้ง่ายขึ้น',
    actorName: 'ตัวอย่างข้อมูล',
    createdAt: '2026-12-10T10:00:00.000Z',
    isSeed: true,
  },
  {
    id: 'seed-s2',
    satisfaction: 4,
    favoriteFeature: 'บันทึกการทำนา',
    suggestion: 'ใช้งานบนมือถือสะดวกดี ตัวอักษรอ่านง่าย',
    actorName: 'ตัวอย่างข้อมูล',
    createdAt: '2026-12-11T11:30:00.000Z',
    isSeed: true,
  },
  {
    id: 'seed-s3',
    satisfaction: 5,
    favoriteFeature: 'แจ้งปัญหา',
    suggestion: 'มีแจ้งเตือนบนกระดิ่งช่วยให้ตามเรื่องเร็วขึ้น',
    actorName: 'ตัวอย่างข้อมูล',
    createdAt: '2026-12-11T15:10:00.000Z',
    isSeed: true,
  },
];

export function loadServiceRatings(): ServiceRatingEntry[] {
  if (typeof window === 'undefined') return SEED_RATINGS;
  try {
    const raw = window.localStorage.getItem(SERVICE_RATINGS_STORAGE_KEY);
    if (!raw) return SEED_RATINGS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_RATINGS;
  } catch {
    return SEED_RATINGS;
  }
}

export function saveServiceRating(entry: Omit<ServiceRatingEntry, 'id' | 'createdAt'>): ServiceRatingEntry[] {
  const current = loadServiceRatings();
  const next: ServiceRatingEntry[] = [
    {
      ...entry,
      id: `rate-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    },
    ...current,
  ];
  try {
    window.localStorage.setItem(SERVICE_RATINGS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(FEEDBACK_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function loadSurveyResponses(): SurveyResponseEntry[] {
  if (typeof window === 'undefined') return SEED_SURVEYS;
  try {
    const raw = window.localStorage.getItem(SURVEY_RESPONSES_STORAGE_KEY);
    if (!raw) return SEED_SURVEYS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_SURVEYS;
  } catch {
    return SEED_SURVEYS;
  }
}

export function saveSurveyResponse(
  entry: Omit<SurveyResponseEntry, 'id' | 'createdAt'>
): SurveyResponseEntry[] {
  const current = loadSurveyResponses();
  const next: SurveyResponseEntry[] = [
    {
      ...entry,
      id: `survey-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    },
    ...current,
  ];
  try {
    window.localStorage.setItem(SURVEY_RESPONSES_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(FEEDBACK_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }
  return next;
}
