'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  Calendar as CalendarIcon,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Download,
  Droplets,
  Plus,
  RefreshCw,
  Square,
  Sun,
  Users,
  User,
  X,
} from 'lucide-react';
import { Button } from './ui/button';
import { Input, Textarea, FieldLabel } from './ui/form-controls';
import {
  ActorContextLike,
  FarmPlot,
  FarmingActivityLog,
  canManagePlot,
  canViewActivityLog,
  normalizeVisibilityMode,
} from '../types/thunglom';

const THUNGLOM_COORDS = {
  lat: 18.2365,
  lng: 100.1902,
} as const;

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const THAI_WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

type WeatherIconType =
  | 'sun'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'storm';

interface DailyWeatherInfo {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  precipitationSum: number;
  precipProbMax: number;
  icon: WeatherIconType;
  label: string;
  riskTag: 'HEAVY_RAIN' | 'RAIN' | 'DROUGHT_RISK' | 'NORMAL';
  advice: string;
}

interface OpenMeteoDailyPayload {
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_sum?: number[];
    precipitation_probability_max?: number[];
  };
}

function toIsoDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatThaiFullDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${d.getDate()} ${THAI_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`;
}

function classifyWmoWeather(
  code: number,
  precipSum: number,
  precipProb: number,
  tempMax: number
): Omit<DailyWeatherInfo, 'date' | 'weatherCode' | 'tempMax' | 'tempMin' | 'precipitationSum' | 'precipProbMax'> {
  if (code >= 95 || code === 65 || code === 81 || code === 82 || precipSum >= 15) {
    return {
      icon: code >= 95 || code >= 81 ? 'storm' : 'rain',
      label: 'ฝนตกหนัก / พายุ',
      riskTag: 'HEAVY_RAIN',
      advice: 'เฝ้าระวังน้ำท่วมขัง ตรวจร่องระบายน้ำรอบแปลง และงดตากเมล็ดพันธุ์กลางแจ้ง',
    };
  }
  if (
    (code >= 51 && code <= 63) ||
    code === 80 ||
    precipSum >= 1.5 ||
    precipProb >= 60
  ) {
    return {
      icon: code === 51 || code === 80 ? 'drizzle' : 'rain',
      label: 'มีฝนตก',
      riskTag: 'RAIN',
      advice: 'ชะลอการพ่นสาร/ปุ๋ยทางใบ และเตรียมผ้าใบคลุมลานตากข้าว',
    };
  }
  if (precipSum < 0.2 && precipProb <= 20 && (code <= 1 || tempMax >= 33)) {
    return {
      icon: code === 0 ? 'sun' : 'partly-cloudy',
      label: 'แดดจัด / เสี่ยงแล้ง',
      riskTag: 'DROUGHT_RISK',
      advice: 'ฝนทิ้งช่วง ควรตรวจระดับน้ำในแปลงนาและวางแผนสูบน้ำเสริมหากดินเริ่มแห้ง',
    };
  }
  if (code === 45 || code === 48) {
    return {
      icon: 'fog',
      label: 'มีหมอก / น้ำค้าง',
      riskTag: 'NORMAL',
      advice: 'รอให้น้ำค้างแห้งก่อนเข้าแปลง ลดความเสี่ยงโรคใบไหม้',
    };
  }
  if (code === 3) {
    return {
      icon: 'cloudy',
      label: 'มีเมฆมาก',
      riskTag: 'NORMAL',
      advice: 'อากาศเหมาะสมกับการดูแลแปลงนาและตัดถอนพันธุ์ปน',
    };
  }
  return {
    icon: code === 0 ? 'sun' : 'partly-cloudy',
    label: 'อากาศโปร่ง',
    riskTag: 'NORMAL',
    advice: 'เหมาะกับการลงแปลงตรวจสุขภาพต้นข้าวและตากเมล็ดพันธุ์',
  };
}

function buildFallbackWeatherMap(): Record<string, DailyWeatherInfo> {
  const today = new Date();
  const sampleCodes = [2, 1, 51, 61, 65, 2, 0, 1, 0, 2, 53, 1, 0, 0];
  const samplePrecip = [0.0, 0.0, 3.2, 11.4, 18.5, 0.4, 0.0, 0.0, 0.0, 0.2, 6.8, 0.0, 0.0, 0.0];
  const sampleProb = [15, 15, 65, 80, 90, 25, 10, 10, 15, 25, 70, 15, 10, 10];
  const sampleMax = [32, 34, 30, 29, 28, 31, 34, 35, 34, 32, 30, 33, 34, 35];
  const sampleMin = [23, 23, 24, 23, 22, 22, 23, 23, 23, 22, 23, 22, 22, 23];

  const map: Record<string, DailyWeatherInfo> = {};
  for (let i = 0; i < 14; i += 1) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const iso = toIsoDateLocal(d);
    const code = sampleCodes[i % sampleCodes.length];
    const precip = samplePrecip[i % samplePrecip.length];
    const prob = sampleProb[i % sampleProb.length];
    const tMax = sampleMax[i % sampleMax.length];
    const tMin = sampleMin[i % sampleMin.length];
    const meta = classifyWmoWeather(code, precip, prob, tMax);
    map[iso] = {
      date: iso,
      weatherCode: code,
      tempMax: tMax,
      tempMin: tMin,
      precipitationSum: precip,
      precipProbMax: prob,
      ...meta,
    };
  }
  return map;
}

function WeatherMiniIcon({
  type,
  className = 'h-3.5 w-3.5',
}: {
  type: WeatherIconType;
  className?: string;
}) {
  switch (type) {
    case 'sun':
      return <Sun className={`${className} text-amber-400`} />;
    case 'partly-cloudy':
      return <CloudSun className={`${className} text-amber-400`} />;
    case 'cloudy':
      return <Cloud className={`${className} text-sky-300`} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-300`} />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-sky-400`} />;
    case 'rain':
      return <CloudRain className={`${className} text-sky-400`} />;
    case 'storm':
      return <CloudLightning className={`${className} text-indigo-400`} />;
    default:
      return <CloudSun className={`${className} text-amber-400`} />;
  }
}

export interface CalendarScheduledAlert {
  id: string;
  mode: 'ONCE' | 'WINDOW';
  time: string;
  windowStart: string;
  windowEnd: string;
  intervalMins: number;
  subject: string;
  body: string;
  dateMode?: 'EVERY_DAY' | 'SINGLE_DATE' | 'DATE_RANGE';
  date?: string;
  dateStart?: string;
  dateEnd?: string;
  enabled?: boolean;
  createdAt?: string;
  lastFiredSlot?: string;
}

export interface ChecklistCalendarViewProps {
  activeActor: ActorContextLike;
  plots: FarmPlot[];
  activityLogs: FarmingActivityLog[];
  scheduledAlerts?: CalendarScheduledAlert[];
  logEndDates?: Record<string, string>;
  noteColors?: Record<string, string>;
  onOpenAlertModal?: () => void;
  onCreateQuickNote?: (payload: {
    title: string;
    note?: string;
    date: string;
  }) => Promise<void> | void;
  onToggleLogDone: (logId: string) => void;
  onAddActivityLog: (payload: {
    plotId: string;
    stage: string;
    date: string;
    endDate?: string;
    title: string;
    note: string;
    done: boolean;
    isPublic: boolean;
    alert?: { enabled: boolean; time: string };
  }) => Promise<unknown> | void;
  onNotify: (msg: string) => void;
}

function addOneDayIso(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setDate(d.getDate() + 1);
  return toIsoDateLocal(d);
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function downloadIcsEvents(
  events: Array<{
    uid: string;
    title: string;
    description?: string;
    startIso: string;
    endIso?: string;
    time?: string;
  }>,
  filename = 'thunglom-calendar.ics'
) {
  if (typeof window === 'undefined' || events.length === 0) return;
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ThungLom Rice Seed GIS//Calendar Sync//TH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];
  events.forEach((ev) => {
    const startCompact = ev.startIso.replace(/-/g, '');
    const endCompact = (ev.endIso && ev.endIso >= ev.startIso ? addOneDayIso(ev.endIso) : addOneDayIso(ev.startIso)).replace(/-/g, '');
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.uid}@thunglom.local`);
    lines.push(`DTSTAMP:${nowStamp}`);
    if (ev.time && /^\d{2}:\d{2}$/.test(ev.time)) {
      const hhmm = ev.time.replace(':', '') + '00';
      const endHour = String((Number(ev.time.slice(0, 2)) + 1) % 24).padStart(2, '0');
      const endHhmm = `${endHour}${ev.time.slice(3, 5)}00`;
      lines.push(`DTSTART:${startCompact}T${hhmm}`);
      lines.push(`DTEND:${(ev.endIso && ev.endIso >= ev.startIso ? ev.endIso : ev.startIso).replace(/-/g, '')}T${endHhmm}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${startCompact}`);
      lines.push(`DTEND;VALUE=DATE:${endCompact}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    if (ev.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
    }
    lines.push('BEGIN:VALARM');
    lines.push('TRIGGER:-PT15M');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcsText(ev.title)}`);
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function buildGoogleCalendarUrl(
  title: string,
  startIso: string,
  endIso?: string,
  details?: string,
  time?: string
): string {
  const s = startIso.replace(/-/g, '');
  const e = (endIso && endIso >= startIso ? addOneDayIso(endIso) : addOneDayIso(startIso)).replace(/-/g, '');
  const dates =
    time && /^\d{2}:\d{2}$/.test(time)
      ? `${s}T${time.replace(':', '')}00/${(endIso && endIso >= startIso ? endIso : startIso).replace(/-/g, '')}T${String(
          (Number(time.slice(0, 2)) + 1) % 24
        ).padStart(2, '0')}${time.slice(3, 5)}00`
      : `${s}/${e}`;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates,
    details: details || 'กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

type CalendarScopeFilter = 'ALL' | 'MINE' | 'GROUP';

export default function ChecklistCalendarView({
  activeActor,
  plots,
  activityLogs,
  scheduledAlerts = [],
  logEndDates,
  noteColors,
  onOpenAlertModal,
  onCreateQuickNote,
  onToggleLogDone,
  onAddActivityLog,
  onNotify,
}: ChecklistCalendarViewProps) {
  const getAlertsForDate = useCallback(
    (isoDate: string) =>
      scheduledAlerts.filter((item) => {
        if (item.enabled === false) return false;
        const dMode = item.dateMode ?? 'EVERY_DAY';
        if (dMode === 'SINGLE_DATE') return item.date === isoDate;
        if (dMode === 'DATE_RANGE') {
          return Boolean(
            item.dateStart && item.dateEnd && isoDate >= item.dateStart && isoDate <= item.dateEnd
          );
        }
        return true;
      }),
    [scheduledAlerts]
  );
  const todayIso = useMemo(() => toIsoDateLocal(new Date()), []);
  const [currentMonth, setCurrentMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [scopeFilter, setScopeFilter] = useState<CalendarScopeFilter>('ALL');

  // Rain/drought weather overlay toggle (Open-Meteo with offline fallback)
  const [showWeatherLayer, setShowWeatherLayer] = useState<boolean>(true);
  const [weatherByDate, setWeatherByDate] = useState<Record<string, DailyWeatherInfo>>(() =>
    buildFallbackWeatherMap()
  );
  const [weatherSource, setWeatherSource] = useState<'LIVE' | 'FALLBACK'>('FALLBACK');
  const [isLoadingWeather, setIsLoadingWeather] = useState<boolean>(false);

  // Quick-add modal for selected calendar date
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [addPlotId, setAddPlotId] = useState<string>('');
  const [addStage, setAddStage] = useState<string>('ระยะแตกกอ');
  const [addEndDate, setAddEndDate] = useState<string>('');
  const [addTitle, setAddTitle] = useState<string>('');
  const [addNote, setAddNote] = useState<string>('');
  const [addDone, setAddDone] = useState<boolean>(false);
  const [addIsPublic, setAddIsPublic] = useState<boolean>(true);
  const [addEnableAlert, setAddEnableAlert] = useState<boolean>(false);
  const [addAlertTime, setAddAlertTime] = useState<string>('08:00');
  const [showCalNoteForm, setShowCalNoteForm] = useState<boolean>(false);
  const [calNoteTitle, setCalNoteTitle] = useState<string>('');
  const [calNoteBody, setCalNoteBody] = useState<string>('');
  const [showCalendarSyncModal, setShowCalendarSyncModal] = useState<boolean>(false);

  const plotById = useMemo(() => {
    const map = new Map<string, FarmPlot>();
    plots.forEach((p) => map.set(p.id, p));
    return map;
  }, [plots]);

  const manageablePlots = useMemo(
    () => plots.filter((p) => canManagePlot(activeActor, p)),
    [activeActor, plots]
  );

  useEffect(() => {
    if (!addPlotId && manageablePlots.length > 0) {
      setAddPlotId(manageablePlots[0].id);
    }
  }, [addPlotId, manageablePlots]);

  const fetchCalendarWeather = useCallback(async (manual = false) => {
    setIsLoadingWeather(true);
    const year = currentMonth.getFullYear();
    const monthIdx = currentMonth.getMonth();
    const monthStart = toIsoDateLocal(new Date(year, monthIdx, 1));
    const daysInMon = new Date(year, monthIdx + 1, 0).getDate();
    const monthEnd = toIsoDateLocal(new Date(year, monthIdx, daysInMon));

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      const nextMap: Record<string, DailyWeatherInfo> = { ...buildFallbackWeatherMap() };

      // 1. เติมค่าประเมินตามฤดูกาลภาคเหนือ (สำหรับวันในเดือนที่เกินระยะพยากรณ์ 16 วัน)
      const isRainySeason = monthIdx >= 4 && monthIdx <= 9; // พ.ค. - ต.ค.
      for (let d = 1; d <= daysInMon; d++) {
        const dateStr = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (!nextMap[dateStr]) {
          const mod = (d * 7 + monthIdx * 3) % 10;
          const precip = isRainySeason ? (mod >= 5 ? (mod === 9 ? 18 : 6.5) : 0) : (mod === 9 ? 3.5 : 0);
          const code = precip >= 15 ? 81 : precip > 0 ? 61 : isRainySeason ? 2 : 0;
          const tMax = monthIdx >= 2 && monthIdx <= 4 ? 36 : isRainySeason ? 32 : 30;
          const tMin = monthIdx >= 10 || monthIdx <= 1 ? 18 : 24;
          const meta = classifyWmoWeather(code, precip, precip > 0 ? 65 : 15, tMax);
          nextMap[dateStr] = {
            date: dateStr,
            weatherCode: code,
            tempMax: tMax,
            tempMin: tMin,
            precipitationSum: precip,
            precipProbMax: precip > 0 ? 65 : 15,
            ...meta,
          };
        }
      }

      // 2. ดึงข้อมูลย้อนหลังจริงของเดือนที่เปิดดู (Open-Meteo Archive)
      let gotLive = false;
      if (monthStart < todayIso) {
        const yesterdayDate = new Date();
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yesterdayIso = toIsoDateLocal(yesterdayDate);
        const archiveEnd = monthEnd < yesterdayIso ? monthEnd : yesterdayIso;
        if (monthStart <= archiveEnd) {
          const archUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${THUNGLOM_COORDS.lat}&longitude=${THUNGLOM_COORDS.lng}&start_date=${monthStart}&end_date=${archiveEnd}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Asia%2FBangkok`;
          const archRes = await fetch(archUrl, { signal: controller.signal }).catch(() => null);
          if (archRes && archRes.ok) {
            const archData = (await archRes.json()) as OpenMeteoDailyPayload;
            const dly = archData.daily;
            if (dly && Array.isArray(dly.time)) {
              gotLive = true;
              dly.time.forEach((dateStr, idx) => {
                const code = dly.weather_code?.[idx] ?? 2;
                const precip = dly.precipitation_sum?.[idx] ?? 0;
                const tMax = dly.temperature_2m_max?.[idx] ?? 32;
                const tMin = dly.temperature_2m_min?.[idx] ?? 23;
                const prob = precip > 0 ? 85 : 10;
                const meta = classifyWmoWeather(code, precip, prob, tMax);
                nextMap[dateStr] = {
                  date: dateStr,
                  weatherCode: code,
                  tempMax: tMax,
                  tempMin: tMin,
                  precipitationSum: precip,
                  precipProbMax: prob,
                  ...meta,
                };
              });
            }
          }
        }
      }

      // 3. ดึงพยากรณ์ล่าสุด + ย้อนหลัง 31 วัน (Open-Meteo Forecast)
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${THUNGLOM_COORDS.lat}&longitude=${THUNGLOM_COORDS.lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&timezone=Asia%2FBangkok&past_days=31&forecast_days=16`;
      const res = await fetch(url, { signal: controller.signal }).catch(() => null);
      if (res && res.ok) {
        const data = (await res.json()) as OpenMeteoDailyPayload;
        const daily = data.daily;
        if (daily && Array.isArray(daily.time)) {
          gotLive = true;
          daily.time.forEach((dateStr, idx) => {
            const code = daily.weather_code?.[idx] ?? 2;
            const precip = daily.precipitation_sum?.[idx] ?? 0;
            const prob = daily.precipitation_probability_max?.[idx] ?? 0;
            const tMax = daily.temperature_2m_max?.[idx] ?? 32;
            const tMin = daily.temperature_2m_min?.[idx] ?? 23;
            const meta = classifyWmoWeather(code, precip, prob, tMax);
            nextMap[dateStr] = {
              date: dateStr,
              weatherCode: code,
              tempMax: tMax,
              tempMin: tMin,
              precipitationSum: precip,
              precipProbMax: prob,
              ...meta,
            };
          });
        }
      }

      setWeatherByDate(nextMap);
      setWeatherSource(gotLive ? 'LIVE' : 'FALLBACK');
      if (manual) {
        onNotify(
          gotLive
            ? 'อัปเดตสถานะฝนตกประจำเดือนจาก Open-Meteo เรียบร้อยแล้ว'
            : 'ไม่สามารถเชื่อมต่อ Open-Meteo ได้ ใช้ข้อมูลประเมินฤดูกาลบ้านทุ่งล้อม ม.9 แทน'
        );
      }
    } catch {
      setWeatherByDate(buildFallbackWeatherMap());
      setWeatherSource('FALLBACK');
      if (manual) {
        onNotify('ไม่สามารถเชื่อมต่อ Open-Meteo ได้ ใช้ข้อมูลพยากรณ์สำรองบ้านทุ่งล้อม ม.9 แทน');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsLoadingWeather(false);
    }
  }, [currentMonth, todayIso, onNotify]);

  useEffect(() => {
    if (showWeatherLayer) {
      void fetchCalendarWeather(false);
    }
  }, [showWeatherLayer, currentMonth, fetchCalendarWeather]);

  const monthlyRainStats = useMemo(() => {
    const year = currentMonth.getFullYear();
    const monthIdx = currentMonth.getMonth();
    const daysInMon = new Date(year, monthIdx + 1, 0).getDate();
    let rainyDays = 0;
    let heavyRainDays = 0;
    let droughtDays = 0;
    let totalRainMm = 0;
    for (let d = 1; d <= daysInMon; d++) {
      const dateStr = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const info = weatherByDate[dateStr];
      if (!info) continue;
      totalRainMm += info.precipitationSum || 0;
      if (info.riskTag === 'HEAVY_RAIN') {
        heavyRainDays += 1;
        rainyDays += 1;
      } else if (info.riskTag === 'RAIN') {
        rainyDays += 1;
      } else if (info.riskTag === 'DROUGHT_RISK') {
        droughtDays += 1;
      }
    }
    return {
      rainyDays,
      heavyRainDays,
      droughtDays,
      totalRainMm: Number(totalRainMm.toFixed(1)),
    };
  }, [currentMonth, weatherByDate]);

  // Visible logs filtered by permission + scope ("ของฉัน" | "กลุ่ม")
  const scopedLogs = useMemo(() => {
    const actorCode = activeActor.memberId ?? activeActor.memberCode ?? '';
    return activityLogs
      .map((log) => {
        const plot = plotById.get(log.plotId);
        if (!plot) return null;
        if (!canViewActivityLog(activeActor, plot, log)) return null;
        const isMine = Boolean(actorCode) && plot.memberId === actorCode;
        const visMode = normalizeVisibilityMode(plot.historyVisibility ?? plot.visibilityMode);
        const isGroupShared =
          !isMine && (visMode === 'PUBLIC' || visMode === 'GROUP_ONLY') && log.isPublic !== false;
        if (scopeFilter === 'MINE' && !isMine) return null;
        if (scopeFilter === 'GROUP' && !isGroupShared) return null;
        return { log, plot, isMine };
      })
      .filter((item): item is { log: FarmingActivityLog; plot: FarmPlot; isMine: boolean } => Boolean(item));
  }, [activeActor, activityLogs, plotById, scopeFilter]);

  const logsByDate = useMemo(() => {
    const map = new Map<string, Array<{ log: FarmingActivityLog; plot: FarmPlot; isMine: boolean }>>();
    scopedLogs.forEach((item) => {
      const dateKey = (item.log.date || '').slice(0, 10);
      if (!dateKey) return;
      const list = map.get(dateKey) ?? [];
      list.push(item);
      map.set(dateKey, list);
    });
    return map;
  }, [scopedLogs]);

  // Upcoming tasks: today through today + 7 days
  const upcomingWeekTasks = useMemo(() => {
    const start = new Date(`${todayIso}T00:00:00`);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    const startIso = toIsoDateLocal(start);
    const endIso = toIsoDateLocal(end);
    return scopedLogs
      .filter(({ log }) => {
        const d = (log.date || '').slice(0, 10);
        return d >= startIso && d <= endIso;
      })
      .sort((a, b) => a.log.date.localeCompare(b.log.date));
  }, [scopedLogs, todayIso]);

  // Calendar grid cells (Sunday -> Saturday)
  const calendarCells = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ iso: string; dayNum: number; inMonth: boolean }> = [];
    // Leading days from previous month
    for (let i = startWeekday - 1; i >= 0; i -= 1) {
      const d = new Date(year, month, -i);
      cells.push({ iso: toIsoDateLocal(d), dayNum: d.getDate(), inMonth: false });
    }
    // Days in current month
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(year, month, day);
      cells.push({ iso: toIsoDateLocal(d), dayNum: day, inMonth: true });
    }
    // Trailing days to complete 5 or 6 weeks
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1];
      const nextD = new Date(`${last.iso}T00:00:00`);
      nextD.setDate(nextD.getDate() + 1);
      cells.push({ iso: toIsoDateLocal(nextD), dayNum: nextD.getDate(), inMonth: false });
    }
    return cells;
  }, [currentMonth]);

  const weeks = useMemo(() => {
    const rows: Array<Array<{ iso: string; dayNum: number; inMonth: boolean }>> = [];
    for (let i = 0; i < calendarCells.length; i += 7) {
      rows.push(calendarCells.slice(i, i + 7));
    }
    return rows;
  }, [calendarCells]);

  const multiDayItems = useMemo(() => {
    const items: Array<{
      id: string;
      label: string;
      startIso: string;
      endIso: string;
      color: string;
    }> = [];

    scopedLogs.forEach(({ log, plot }) => {
      const startIso = (log.date || '').slice(0, 10);
      const endIso = logEndDates?.[log.id];
      if (startIso && endIso && endIso > startIso) {
        items.push({
          id: `log-${log.id}`,
          label: `${log.title} (${plot.name})`,
          startIso,
          endIso,
          color: noteColors?.[log.id] || (log.done ? '#15803d' : '#d97706'),
        });
      }
    });

    scheduledAlerts.forEach((al) => {
      if (
        al.enabled !== false &&
        al.dateMode === 'DATE_RANGE' &&
        al.dateStart &&
        al.dateEnd &&
        al.dateEnd >= al.dateStart
      ) {
        items.push({
          id: `alert-${al.id}`,
          label: `🔔 ${al.subject}`,
          startIso: al.dateStart,
          endIso: al.dateEnd,
          color: '#0284c7',
        });
      }
    });

    return items;
  }, [scopedLogs, logEndDates, noteColors, scheduledAlerts]);

  const jumpToDate = (isoDate: string) => {
    const d = new Date(`${isoDate}T00:00:00`);
    if (!Number.isNaN(d.getTime())) {
      setCurrentMonth(new Date(d.getFullYear(), d.getMonth(), 1));
      setSelectedDate(isoDate);
    }
  };

  const selectedDayLogs = useMemo(() => {
    return scopedLogs.filter(({ log }) => {
      const start = (log.date || '').slice(0, 10);
      if (!start) return false;
      if (start === selectedDate) return true;
      const end = logEndDates?.[log.id];
      return Boolean(end && end > start && start <= selectedDate && selectedDate <= end);
    });
  }, [scopedLogs, selectedDate, logEndDates]);
  const selectedDayWeather = showWeatherLayer ? weatherByDate[selectedDate] : undefined;

  const handleSubmitQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addPlotId || !addTitle.trim()) return;
    await onAddActivityLog({
      plotId: addPlotId,
      stage: addStage,
      date: selectedDate,
      endDate: addEndDate && addEndDate > selectedDate ? addEndDate : undefined,
      title: addTitle.trim(),
      note: addNote.trim(),
      done: addDone,
      isPublic: addIsPublic,
      alert: addEnableAlert ? { enabled: true, time: addAlertTime } : undefined,
    });
    setAddTitle('');
    setAddNote('');
    setAddEndDate('');
    setAddEnableAlert(false);
    setAddDone(false);
    setShowAddModal(false);
  };

  const monthTitle = `${THAI_MONTHS[currentMonth.getMonth()]} ${currentMonth.getFullYear() + 543}`;

  return (
    <div className="space-y-4">
      {/* แถบแจ้งเตือน: งานวันนี้และ 7 วันข้างหน้า */}
      <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 sm:p-3 shadow-2xs dark:border-amber-700/60 dark:bg-amber-950/35">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-100">
            <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0" />
            <span>
              งานวันนี้และ 7 วันข้างหน้า ({upcomingWeekTasks.length} รายการ)
            </span>
          </div>
          {upcomingWeekTasks.length > 0 && (
            <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-200">
              คลิกที่รายการเพื่อกระโดดไปยังวันที่ในปฏิทิน
            </span>
          )}
        </div>
        {upcomingWeekTasks.length === 0 ? (
          <p className="mt-1 text-xs font-medium text-amber-900 dark:text-amber-100">
            ยังไม่มีงานช่วง 7 วันข้างหน้า — แตะเลือกวันในปฏิทินเพื่อเพิ่มบันทึกได้เลย
          </p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {upcomingWeekTasks.slice(0, 8).map(({ log, plot }) => {
              const isToday = log.date.slice(0, 10) === todayIso;
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => jumpToDate(log.date.slice(0, 10))}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                    selectedDate === log.date.slice(0, 10)
                      ? 'border-emerald-700 bg-emerald-900 text-white'
                      : log.done
                      ? 'border-emerald-200 bg-white text-emerald-950 hover:bg-emerald-50'
                      : 'border-amber-300 bg-white text-stone-900 hover:bg-amber-100/70'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      log.done ? 'bg-emerald-600' : 'bg-amber-600'
                    }`}
                  />
                  <span className="font-bold">
                    {isToday ? 'วันนี้' : formatThaiFullDate(log.date.slice(0, 10))}
                  </span>
                  <span className="truncate max-w-[14rem]">
                    · {plot.name}: {log.title}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* แถบควบคุมปฏิทิน: เดือน, ตัวกรองของฉัน/กลุ่ม, ปุ่มชั้นข้อมูลฝน */}
      <section className="rounded-xl border border-stone-200 bg-white p-3 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setCurrentMonth(
                  (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                )
              }
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold text-stone-800 hover:bg-stone-100"
              aria-label="เดือนก่อน"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">เดือนก่อน</span>
            </button>
            <div className="min-w-[10.5rem] text-center font-heading text-base sm:text-lg font-bold text-stone-950">
              {monthTitle}
            </div>
            <button
              type="button"
              onClick={() =>
                setCurrentMonth(
                  (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                )
              }
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold text-stone-800 hover:bg-stone-100"
              aria-label="เดือนถัดไป"
            >
              <span className="hidden sm:inline">เดือนถัดไป</span>
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => jumpToDate(todayIso)}
              className="inline-flex min-h-10 items-center rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-950 hover:bg-emerald-100"
            >
              วันนี้
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* ตัวกรอง ของฉัน | กลุ่ม */}
            <div
              className="inline-flex rounded-lg border border-stone-300 bg-stone-50 p-1 text-xs font-bold"
              role="group"
              aria-label="กรองเจ้าของบันทึก"
            >
              {(
                [
                  { id: 'ALL', label: 'ทั้งหมด', icon: CalendarIcon },
                  { id: 'MINE', label: 'ของฉัน', icon: User },
                  { id: 'GROUP', label: 'แชร์กับฉัน', icon: Users },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={scopeFilter === id}
                  onClick={() => setScopeFilter(id)}
                  className={`inline-flex min-h-9 items-center gap-1 rounded-md px-2.5 py-1 transition ${
                    scopeFilter === id
                      ? 'bg-emerald-900 text-white'
                      : 'text-stone-700 hover:bg-stone-200/70'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* ปุ่มเปิด-ปิดชั้นข้อมูลฝนตก-ฝนแล้งบนปฏิทิน */}
            <button
              type="button"
              aria-pressed={showWeatherLayer}
              onClick={() => setShowWeatherLayer((prev) => !prev)}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors ${
                showWeatherLayer
                  ? 'border-sky-600 bg-sky-700 text-white hover:bg-sky-800 shadow-xs'
                  : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
              }`}
            >
              <CloudRain className={`h-4 w-4 ${showWeatherLayer ? 'text-white' : 'text-stone-500'}`} />
              <span>แสดงฝนตก-ฝนแล้งบนปฏิทิน</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCalendarSyncModal(true)}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-950 hover:bg-emerald-100"
              title="เชื่อมปฏิทินบนมือถือและคอมพิวเตอร์อัตโนมัติ (Webcal / Google Calendar / .ics)"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>เชื่อมปฏิทินเครื่อง / มือถือ</span>
            </button>

            <button
              type="button"
              onClick={() => void fetchCalendarWeather(true)}
              disabled={!showWeatherLayer || isLoadingWeather}
              aria-hidden={!showWeatherLayer}
              tabIndex={showWeatherLayer ? 0 : -1}
              title="รีเฟรชพยากรณ์อากาศ Open-Meteo"
              className={`inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-60 transition-opacity ${
                showWeatherLayer ? 'opacity-100' : 'opacity-0 pointer-events-none select-none'
              }`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoadingWeather ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">
                {weatherSource === 'LIVE' ? 'Open-Meteo' : 'ข้อมูลสำรอง'}
              </span>
            </button>
          </div>
        </div>

        {/* สรุปสถานะฝนตกประจำเดือนที่เปิดดู */}
        {showWeatherLayer && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-semibold text-stone-800">
              <span className="inline-flex items-center gap-1 text-sky-900 font-bold">
                <Droplets className="h-3.5 w-3.5 text-sky-700" />
                <span>สรุปฝนเดือน{THAI_MONTHS[currentMonth.getMonth()]}:</span>
              </span>
              <span>ฝนตก <strong className="text-sky-800">{monthlyRainStats.rainyDays}</strong> วัน</span>
              <span>ฝนหนัก <strong className="text-indigo-800">{monthlyRainStats.heavyRainDays}</strong> วัน</span>
              <span>อากาศร้อน/แห้ง <strong className="text-amber-800">{monthlyRainStats.droughtDays}</strong> วัน</span>
              <span>น้ำฝนรวม <strong className="text-sky-900">{monthlyRainStats.totalRainMm} มม.</strong></span>
            </div>
            <span className="text-[11px] font-medium text-sky-800">
              {weatherSource === 'LIVE' ? 'ข้อมูลจริง + พยากรณ์ Open-Meteo' : 'ค่าประเมินตามฤดูกาล'}
            </span>
          </div>
        )}

        {/* ตารางปฏิทินรายเดือน + แผงรายละเอียดวันที่เลือก */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-8">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-stone-600 pb-1.5">
              {THAI_WEEKDAYS.map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              {weeks.map((week, weekIdx) => {
                const weekStart = week[0]?.iso ?? '';
                const weekEnd = week[week.length - 1]?.iso ?? '';
                const weekSpans = multiDayItems
                  .filter((item) => item.startIso <= weekEnd && item.endIso >= weekStart)
                  .map((item) => {
                    const clampedStart = item.startIso > weekStart ? item.startIso : weekStart;
                    const clampedEnd = item.endIso < weekEnd ? item.endIso : weekEnd;
                    const startIdx = week.findIndex((c) => c.iso === clampedStart);
                    const endIdx = week.findIndex((c) => c.iso === clampedEnd);
                    if (startIdx === -1 || endIdx === -1) return null;
                    return {
                      ...item,
                      startCol: startIdx + 1,
                      endCol: endIdx + 1,
                      isStartWeek: item.startIso >= weekStart && item.startIso <= weekEnd,
                      isEndWeek: item.endIso >= weekStart && item.endIso <= weekEnd,
                    };
                  })
                  .filter((s): s is NonNullable<typeof s> => Boolean(s));

                return (
                  <div key={week[0]?.iso ?? `week-${weekIdx}`} className="space-y-1">
                    {weekSpans.length > 0 && (
                      <div className="grid grid-cols-7 gap-1">
                        {weekSpans.map((span) => (
                          <button
                            key={`${span.id}-${weekIdx}`}
                            type="button"
                            onClick={() => jumpToDate(span.startIso)}
                            title={`${span.label} (${span.startIso} → ${span.endIso})`}
                            style={{
                              gridColumn: `${span.startCol} / ${span.endCol + 1}`,
                              backgroundColor: span.color,
                            }}
                            className={`truncate px-2 py-0.5 text-left text-[10px] font-bold text-white shadow-2xs transition hover:opacity-90 ${
                              span.isStartWeek ? 'rounded-l-full' : ''
                            } ${span.isEndWeek ? 'rounded-r-full' : ''}`}
                          >
                            {span.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="grid grid-cols-7 gap-1">
                      {week.map((cell) => {
                        const items = logsByDate.get(cell.iso) ?? [];
                        const doneCount = items.filter((i) => i.log.done).length;
                        const todoCount = items.length - doneCount;
                        const w = showWeatherLayer ? weatherByDate[cell.iso] : undefined;
                        const isSelected = cell.iso === selectedDate;
                        const isToday = cell.iso === todayIso;

                        return (
                          <button
                            key={cell.iso}
                            type="button"
                            onClick={() => {
                              setSelectedDate(cell.iso);
                              if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                                document
                                  .getElementById('calendar-day-details')
                                  ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                              }
                            }}
                            className={`min-h-[3.75rem] sm:min-h-[6rem] flex flex-col justify-between rounded-xl border p-1 sm:p-1.5 text-left transition ${
                              isSelected
                                ? 'border-emerald-700 bg-emerald-50/90 ring-2 ring-emerald-600/30'
                                : isToday
                                ? 'border-amber-400 bg-amber-50/50 hover:bg-amber-50'
                                : cell.inMonth
                                ? 'border-stone-200 bg-white hover:bg-stone-50'
                                : 'border-stone-100 bg-stone-50/60 text-stone-400 hover:bg-stone-100/70'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-0.5 sm:gap-1 w-full">
                              <span
                                className={`inline-flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full text-[11px] sm:text-xs font-extrabold ${
                                  isToday
                                    ? 'bg-amber-400 text-stone-950'
                                    : isSelected
                                    ? 'bg-emerald-900 text-white'
                                    : cell.inMonth
                                    ? 'text-stone-900 dark:text-stone-100'
                                    : 'text-stone-400'
                                }`}
                              >
                                {cell.dayNum}
                              </span>
                              <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
                                {getAlertsForDate(cell.iso).length > 0 && (
                                  <span
                                    title="มีรายการตั้งเวลาแจ้งเตือน"
                                    className="inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1 sm:px-1.5 py-0.5 text-[9px] sm:text-[10px] font-extrabold text-stone-950"
                                  >
                                    <Bell className="h-2.5 w-2.5 hidden sm:inline" />
                                    <span>{getAlertsForDate(cell.iso).length}</span>
                                  </span>
                                )}
                                {items.length > 0 && (
                                  <span className="hidden sm:inline-flex rounded-full bg-emerald-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    {items.length}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* ชั้นข้อมูลฝนตก-ฝนแล้ง */}
                            {w && (
                              <div className="mt-1 sm:mt-1.5 space-y-1 w-full">
                                <div className="flex items-center gap-1 sm:gap-1.5">
                                  <WeatherMiniIcon type={w.icon} className="h-5 w-5 sm:h-7 sm:w-7 shrink-0" />
                                  <div className="min-w-0 leading-tight hidden sm:block">
                                    {w.precipitationSum >= 0.2 ? (
                                      <div className="text-xs font-extrabold text-sky-700 dark:text-sky-300 truncate">
                                        {w.precipitationSum.toFixed(1)} มม.
                                      </div>
                                    ) : (
                                      <div className="text-xs font-extrabold text-stone-800 dark:text-stone-100 truncate">
                                        {Math.round(w.tempMax)}°C
                                      </div>
                                    )}
                                    <div
                                      className={`text-[10px] font-medium truncate ${
                                        isSelected
                                          ? 'text-emerald-900 dark:text-emerald-100'
                                          : 'text-stone-500 dark:text-stone-300'
                                      }`}
                                    >
                                      {w.label}
                                    </div>
                                  </div>
                                </div>
                                {w.riskTag === 'HEAVY_RAIN' && (
                                  <span className="hidden sm:inline-block rounded bg-sky-700 px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                                    ฝนหนัก
                                  </span>
                                )}
                                {w.riskTag === 'DROUGHT_RISK' && (
                                  <span className="hidden sm:inline-block rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-stone-950 leading-none">
                                    เสี่ยงแล้ง
                                  </span>
                                )}
                              </div>
                            )}

                            {/* จุดสีสถานะงาน */}
                            <div className="mt-auto pt-1 flex items-center gap-1 flex-wrap">
                              {todoCount > 0 && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-800"
                                  title={`ยังไม่เสร็จ ${todoCount} รายการ`}
                                >
                                  <span className="h-2 w-2 rounded-full bg-amber-600" />
                                  <span className="hidden sm:inline">{todoCount}</span>
                                </span>
                              )}
                              {doneCount > 0 && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-800"
                                  title={`เสร็จแล้ว ${doneCount} รายการ`}
                                >
                                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                                  <span className="hidden sm:inline">{doneCount}</span>
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2 text-[11px] font-semibold text-stone-600 dark:text-stone-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                <span>ทำเสร็จแล้ว</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span>ยังไม่เสร็จ / แจ้งเตือน</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-5 rounded-full bg-sky-600" />
                <span>กิจกรรม / แจ้งเตือนหลายวัน</span>
              </span>
            </div>
          </div>

          {/* แผงรายละเอียดวันที่เลือก */}
          <div
            id="calendar-day-details"
            className="lg:col-span-4 rounded-xl border border-stone-200 bg-stone-50 p-3.5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2 border-b border-stone-200 pb-2.5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  รายละเอียดประจำวัน
                </div>
                <h3 className="font-heading text-base font-bold text-stone-950">
                  {formatThaiFullDate(selectedDate)}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {manageablePlots.length > 0 && (
                  <Button
                    type="button"
                    onClick={() => setShowAddModal(true)}
                    className="min-h-9 px-2.5 py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    <span>+ บันทึกวันนี้</span>
                  </Button>
                )}
                {Boolean(activeActor.memberId) && onCreateQuickNote && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowCalNoteForm((prev) => !prev)}
                    className="min-h-9 px-2.5 py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    <span>+ โน้ตวันนี้</span>
                  </Button>
                )}
                {Boolean(activeActor.memberId) && onOpenAlertModal && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onOpenAlertModal}
                    className="min-h-9 px-2.5 py-1.5 text-xs"
                  >
                    <Bell className="h-3.5 w-3.5 mr-1 text-amber-600" />
                    <span>แจ้งเตือน</span>
                  </Button>
                )}
              </div>
            </div>

            {showCalNoteForm && onCreateQuickNote && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!calNoteTitle.trim()) return;
                  await onCreateQuickNote({
                    title: calNoteTitle.trim(),
                    note: calNoteBody.trim(),
                    date: selectedDate,
                  });
                  setCalNoteTitle('');
                  setCalNoteBody('');
                  setShowCalNoteForm(false);
                }}
                className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-2.5 space-y-2 text-xs"
              >
                <Input
                  required
                  value={calNoteTitle}
                  onChange={(e) => setCalNoteTitle(e.target.value)}
                  placeholder={`จดโน้ตวันที่ ${selectedDate}...`}
                  className="h-8 text-xs"
                />
                <Input
                  value={calNoteBody}
                  onChange={(e) => setCalNoteBody(e.target.value)}
                  placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)..."
                  className="h-8 text-xs"
                />
                <div className="flex justify-end gap-1.5">
                  <Button type="button" size="sm" variant="outline" onClick={() => setShowCalNoteForm(false)} className="h-7 text-[11px]">
                    ยกเลิก
                  </Button>
                  <Button type="submit" size="sm" disabled={!calNoteTitle.trim()} className="h-7 text-[11px]">
                    บันทึกโน้ต
                  </Button>
                </div>
              </form>
            )}

            {/* พยากรณ์อากาศของวันที่เลือก */}
            {selectedDayWeather ? (
              <div
                className={`rounded-xl border p-2.5 text-xs space-y-1 ${
                  selectedDayWeather.riskTag === 'HEAVY_RAIN'
                    ? 'border-sky-300 bg-sky-50 text-sky-950 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-100'
                    : selectedDayWeather.riskTag === 'DROUGHT_RISK'
                    ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100'
                    : 'border-stone-200 bg-white text-stone-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <WeatherMiniIcon type={selectedDayWeather.icon} className="h-4 w-4" />
                    {selectedDayWeather.label}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="h-3.5 w-3.5 text-sky-700" />
                    {selectedDayWeather.precipitationSum.toFixed(1)} มม. ({selectedDayWeather.precipProbMax}%)
                  </span>
                </div>
                <div className="text-[11px] text-stone-600">
                  อุณหภูมิ {selectedDayWeather.tempMin}°–{selectedDayWeather.tempMax}°C
                </div>
                <p className="text-[11px] leading-relaxed">{selectedDayWeather.advice}</p>
              </div>
            ) : showWeatherLayer ? (
              <div className="rounded-lg border border-stone-200 bg-white p-2.5 text-[11px] text-stone-600">
                ไม่มีข้อมูลพยากรณ์ล่วงหน้าสำหรับวันนี้ (Open-Meteo แสดงล่วงหน้า 16 วันนับจากวันนี้)
              </div>
            ) : null}

            {/* แจ้งเตือนที่ตั้งเวลาไว้ในวันนี้ */}
            {getAlertsForDate(selectedDate).length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-amber-950">
                  <span className="inline-flex items-center gap-1.5">
                    <Bell className="h-3.5 w-3.5 text-amber-600" />
                    <span>ตั้งเตือนวันนี้ ({getAlertsForDate(selectedDate).length})</span>
                  </span>
                  {onOpenAlertModal && (
                    <button
                      type="button"
                      onClick={onOpenAlertModal}
                      className="text-[11px] font-bold text-emerald-800 underline underline-offset-2"
                    >
                      จัดการเวลาเตือน
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {getAlertsForDate(selectedDate).map((al) => {
                    const startIso = al.dateStart || al.date || selectedDate;
                    const endIso = al.dateEnd;
                    const alertTime = al.mode === 'ONCE' ? al.time : al.windowStart;
                    return (
                      <div
                        key={al.id}
                        className="rounded-lg border border-amber-200/80 bg-white px-2.5 py-2 text-[11px] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-bold text-stone-900">{al.subject}</span>
                          <span className="shrink-0 font-semibold text-amber-800">
                            {al.mode === 'ONCE'
                              ? `${al.time} น.`
                              : `${al.windowStart}–${al.windowEnd} น.`}
                          </span>
                        </div>
                        {endIso && endIso > startIso && (
                          <div className="text-[10px] font-semibold text-sky-700">
                            ช่วงแจ้งเตือน: {startIso} → {endIso}
                          </div>
                        )}
                        {(al.createdAt || al.lastFiredSlot) && (
                          <div className="text-[10px] text-stone-500">
                            {al.createdAt ? `ตั้งเมื่อ ${al.createdAt.slice(0, 16).replace('T', ' ')}` : ''}
                            {al.createdAt && al.lastFiredSlot ? ' • ' : ''}
                            {al.lastFiredSlot ? `แจ้งล่าสุด ${al.lastFiredSlot}` : ''}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              downloadIcsEvents(
                                [
                                  {
                                    uid: `alert-${al.id}`,
                                    title: `🔔 ${al.subject}`,
                                    description: al.body,
                                    startIso,
                                    endIso,
                                    time: alertTime,
                                  },
                                ],
                                `alert-${startIso}.ics`
                              );
                              onNotify('ดาวน์โหลดไฟล์แจ้งเตือน (.ics) สำหรับปฏิทินเครื่องแล้ว');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-stone-200 bg-stone-50 px-2 py-0.5 text-[10px] font-bold text-stone-700 hover:bg-emerald-50 hover:text-emerald-900"
                          >
                            <Download className="h-3 w-3" />
                            <span>ลงปฏิทินเครื่อง (.ics)</span>
                          </button>
                          <a
                            href={buildGoogleCalendarUrl(al.subject, startIso, endIso, al.body, alertTime)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-800 hover:bg-sky-100"
                          >
                            <CalendarPlus className="h-3 w-3" />
                            <span>Google Calendar</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* รายการกิจกรรมในวันนี้ */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-stone-800">
                <span>กิจกรรมในวันนี้ ({selectedDayLogs.length})</span>
                <Link
                  href="/weather"
                  className="text-[11px] font-bold text-emerald-900 underline underline-offset-2"
                >
                  ดูหน้าพยากรณ์เต็ม
                </Link>
              </div>

              {selectedDayLogs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-white p-4 text-center text-xs text-stone-600">
                  ยังไม่มีบันทึกกิจกรรมในวันนี้
                </div>
              ) : (
                <div className="max-h-[26rem] space-y-2 overflow-y-auto pr-0.5">
                  {selectedDayLogs.map(({ log, plot }) => {
                    const canToggle = canManagePlot(activeActor, plot);
                    const start = (log.date || '').slice(0, 10);
                    const end = logEndDates?.[log.id];
                    const isMultiDay = Boolean(end && end > start);
                    const customColor = noteColors?.[log.id];
                    return (
                      <div
                        key={log.id}
                        style={
                          customColor
                            ? {
                                borderColor: customColor,
                                borderLeftWidth: '4px',
                                backgroundColor: `${customColor}14`,
                              }
                            : undefined
                        }
                        className={`rounded-xl border p-2.5 text-xs space-y-1.5 ${
                          customColor ? '' : 'border-stone-200 bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            {canToggle ? (
                              <button
                                type="button"
                                onClick={() => onToggleLogDone(log.id)}
                                title={log.done ? 'ทำเสร็จแล้ว (คลิกเพื่อเปลี่ยน)' : 'ยังไม่เสร็จ (คลิกเพื่อทำเครื่องหมายเสร็จ)'}
                                className="mt-0.5 shrink-0 text-emerald-800 hover:text-emerald-950"
                              >
                                {log.done ? (
                                  <Check className="h-4 w-4 rounded bg-emerald-800 text-white p-0.5" />
                                ) : (
                                  <Square className="h-4 w-4 text-amber-700" />
                                )}
                              </button>
                            ) : (
                              <span
                                className={`mt-1 h-2.5 w-2.5 rounded-full shrink-0 ${
                                  log.done ? 'bg-emerald-600' : 'bg-amber-600'
                                }`}
                              />
                            )}
                            <div className="min-w-0">
                              <div
                                className={`font-bold ${
                                  log.done ? 'line-through text-stone-500' : 'text-stone-950'
                                }`}
                              >
                                {log.title}
                              </div>
                              <div className="text-[11px] text-stone-600">
                                แปลง: <strong className="text-emerald-900">{plot.name}</strong> • โดย{' '}
                                {log.by || plot.ownerName}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              log.done
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {log.done ? 'เสร็จแล้ว' : 'ยังไม่เสร็จ'}
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-600">
                          ระยะ: {log.stage} • บันทึกวันที่ {start}
                          {isMultiDay ? ` → ${end}` : ''}
                        </div>
                        {isMultiDay && (
                          <div className="text-[11px] font-semibold text-emerald-800">
                            ช่วงเวลา: {start} → {end}
                          </div>
                        )}
                        {log.note && (
                          <p className="rounded-lg bg-stone-50 px-2 py-1 text-[11px] text-stone-700">
                            {log.note}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              downloadIcsEvents(
                                [
                                  {
                                    uid: `log-${log.id}`,
                                    title: `${log.title} (${plot.name})`,
                                    description: `${log.stage}${log.note ? ` — ${log.note}` : ''}`,
                                    startIso: start,
                                    endIso: end,
                                  },
                                ],
                                `activity-${start}.ics`
                              );
                              onNotify('ดาวน์โหลดไฟล์ .ics สำหรับปฏิทินมือถือ/คอมแล้ว');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[10px] font-bold text-stone-700 hover:bg-emerald-50 hover:text-emerald-900"
                          >
                            <Download className="h-3 w-3" />
                            <span>ปฏิทินเครื่อง (.ics)</span>
                          </button>
                          <a
                            href={buildGoogleCalendarUrl(
                              `${log.title} (${plot.name})`,
                              start,
                              end,
                              `${log.stage}${log.note ? ` — ${log.note}` : ''}`
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-[10px] font-bold text-sky-800 hover:bg-sky-100"
                          >
                            <CalendarPlus className="h-3 w-3" />
                            <span>Google Calendar</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Modal เชื่อมปฏิทินเครื่อง / มือถืออัตโนมัติ */}
      {showCalendarSyncModal && (() => {
        const host = typeof window !== 'undefined' ? window.location.hostname : '127.0.0.1';
        const feedHttpUrl = `http://${host}:8000/api/calendar.ics`;
        const feedWebcalUrl = `webcal://${host}:8000/api/calendar.ics`;
        return (
          <div
            className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/65 p-4"
            onClick={() => setShowCalendarSyncModal(false)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl space-y-3 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
                <h3 className="font-heading text-base font-bold text-stone-950 flex items-center gap-2">
                  <CalendarPlus className="h-4 w-4 text-emerald-700" />
                  <span>เชื่อมปฏิทินเครื่องและมือถือ</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCalendarSyncModal(false)}
                  className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-stone-600 leading-relaxed">
                เลือกวิธีเชื่อมตารางบันทึกทำนาและแจ้งเตือนเข้าแอปปฏิทินบน iPhone, Android, Windows หรือ Mac ได้ทันที:
              </p>
              <div className="space-y-2">
                <a
                  href={feedWebcalUrl}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 font-bold text-white hover:bg-emerald-900"
                >
                  <CalendarPlus className="h-4 w-4" />
                  <span>เปิดเชื่อมปฏิทินอัตโนมัติทันที (iOS / Mac / Outlook)</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(feedHttpUrl);
                    onNotify('คัดลอกลิงก์ปฏิทิน (.ics) แล้ว — นำไปวางใน Google Calendar → จาก URL ได้เลย');
                  }}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-sky-300 bg-sky-50 px-4 font-bold text-sky-900 hover:bg-sky-100"
                >
                  <span>คัดลอกลิงก์ Feed สำหรับ Google Calendar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const events = [
                      ...scopedLogs.map(({ log, plot }) => ({
                        uid: `log-${log.id}`,
                        title: `${log.title} (${plot.name})`,
                        description: `${log.stage}${log.note ? ` — ${log.note}` : ''}`,
                        startIso: (log.date || '').slice(0, 10),
                        endIso: logEndDates?.[log.id],
                      })),
                      ...scheduledAlerts
                        .filter((a) => a.enabled !== false && (a.date || a.dateStart))
                        .map((a) => ({
                          uid: `alert-${a.id}`,
                          title: `🔔 ${a.subject}`,
                          description: a.body,
                          startIso: (a.dateStart || a.date || todayIso).slice(0, 10),
                          endIso: a.dateEnd,
                          time: a.mode === 'ONCE' ? a.time : a.windowStart,
                        })),
                    ].filter((ev) => Boolean(ev.startIso));
                    if (events.length === 0) {
                      onNotify('ยังไม่มีกิจกรรมหรือแจ้งเตือนสำหรับส่งออก');
                      return;
                    }
                    downloadIcsEvents(events, `thunglom-${selectedDate.slice(0, 7)}.ics`);
                    onNotify(`ดาวน์โหลดไฟล์ปฏิทิน ${events.length} รายการ (.ics) แล้ว`);
                  }}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 font-bold text-stone-800 hover:bg-stone-50"
                >
                  <Download className="h-4 w-4" />
                  <span>ดาวน์โหลดไฟล์ .ics (บันทึก + แจ้งเตือนเดือนนี้)</span>
                </button>
              </div>
              <div className="rounded-lg bg-stone-50 p-2.5 text-[11px] text-stone-600 break-all">
                ลิงก์ Feed: <code>{feedHttpUrl}</code>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal เพิ่มบันทึกในวันนี้ (ตั้งค่า activityDate = selectedDate อัตโนมัติ) */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/65 p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="font-heading text-base font-bold text-stone-950">
                  เพิ่มบันทึกกิจกรรมในวันนี้
                </h3>
                <p className="text-xs font-semibold text-emerald-800">
                  วันที่บันทึก: {formatThaiFullDate(selectedDate)} ({selectedDate})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitQuickAdd} className="space-y-3">
              <div>
                <FieldLabel>เลือกแปลงนา</FieldLabel>
                <select
                  value={addPlotId}
                  onChange={(e) => setAddPlotId(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-900"
                  required
                >
                  {manageablePlots.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.ownerName})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>ระยะการเพาะปลูก</FieldLabel>
                <select
                  value={addStage}
                  onChange={(e) => setAddStage(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-900"
                >
                  <option value="ไม่ระบุระยะ (บันทึกทั่วไป)">ไม่ระบุระยะ (บันทึกทั่วไป)</option>
                  <option value="ระยะเตรียมดินและเพาะกล้า">ระยะเตรียมดินและเพาะกล้า</option>
                  <option value="ระยะปักดำ">ระยะปักดำ</option>
                  <option value="ระยะแตกกอ">ระยะแตกกอ</option>
                  <option value="ระยะตั้งท้องและออกรวง">ระยะตั้งท้องและออกรวง</option>
                  <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
                  <option value="อื่นๆ">อื่นๆ</option>
                </select>
              </div>
              <div>
                <FieldLabel>ชื่อกิจกรรม</FieldLabel>
                <Input
                  type="text"
                  value={addTitle}
                  onChange={(e) => setAddTitle(e.target.value)}
                  placeholder="เช่น ตรวจระดับน้ำและตัดถอนพันธุ์ปน"
                  required
                />
              </div>
              <div>
                <FieldLabel>หมายเหตุเพิ่มเติม</FieldLabel>
                <Textarea
                  rows={2}
                  value={addNote}
                  onChange={(e) => setAddNote(e.target.value)}
                  placeholder="รายละเอียดการดูแลแปลงหรือข้อสังเกต..."
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <FieldLabel>ถึงวันที่ (ไม่บังคับ — ลากแถบยาวบนปฏิทิน)</FieldLabel>
                  <Input
                    type="date"
                    min={selectedDate}
                    value={addEndDate}
                    onChange={(e) => setAddEndDate(e.target.value)}
                  />
                </div>
                <div className="flex flex-col justify-end gap-1.5">
                  <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 text-xs font-bold text-amber-950">
                    <input
                      type="checkbox"
                      checked={addEnableAlert}
                      onChange={(e) => setAddEnableAlert(e.target.checked)}
                      className="h-4 w-4 accent-amber-600"
                    />
                    <Bell className="h-3.5 w-3.5 text-amber-700" />
                    <span>ตั้งเวลาแจ้งเตือน</span>
                  </label>
                  {addEnableAlert && (
                    <Input
                      type="time"
                      value={addAlertTime}
                      onChange={(e) => setAddAlertTime(e.target.value)}
                      aria-label="เวลาแจ้งเตือน"
                    />
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-stone-800">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addDone}
                    onChange={(e) => setAddDone(e.target.checked)}
                    className="h-4 w-4 rounded border-stone-300 text-emerald-800"
                  />
                  <span>ทำเสร็จแล้ว</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addIsPublic}
                    onChange={(e) => setAddIsPublic(e.target.checked)}
                    className="h-4 w-4 rounded border-stone-300 text-emerald-800"
                  />
                  <span>เปิดเผยให้สมาชิกในกลุ่มดูได้</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddModal(false)}
                >
                  ยกเลิก
                </Button>
                <Button type="submit">บันทึกกิจกรรม</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
