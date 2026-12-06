'use client';

import { Input } from './ui/form-controls';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Edit3,
  FileCheck2,
  Info,
  MapPin,
  Minus,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sprout,
  Sun,
  Thermometer,
  TrendingDown,
  TrendingUp,
  Wind,
  X,
} from 'lucide-react';
import { useThungLom } from '../context/ThungLomContext';
import { API_BASE_URL, buildActorHeaders } from '../types/thunglom';

export interface WeatherMarketPanelProps {
  onNavigateTab: (tab: string) => void;
  onNotify: (msg: string) => void;
}

type RiceVarietyKey = string;

interface RiceMarketVariety {
  key: RiceVarietyKey;
  name: string;
  days: number;
  priceToday: number;
  priceTomorrow: number;
  priceMin: number;
  priceMax: number;
  moistureStd: string;
  marketNote: string;
}

interface NearbyRiceMill {
  id: string;
  name: string;
  owner: string;
  phone: string;
  lat: number;
  lng: number;
  priceRate: string;
  priceUnit: string;
  description: string;
  memberQualityBonus?: string;
}

type WeatherIconType =
  | 'sun'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'storm';

interface WmoWeatherInfo {
  title: string;
  icon: WeatherIconType;
  rainState: 'DRY' | 'NORMAL' | 'RAIN' | 'HEAVY_RAIN';
  advice: string;
}

interface OpenMeteoResponse {
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    precipitation: number;
    rain?: number;
    wind_speed_10m: number;
    weather_code: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    precipitation_probability_max: number[];
  };
}

const THUNGLOM_COORDS = {
  lat: 18.2365,
  lng: 100.1902,
} as const;

const PRICE_STORAGE_KEY = 'thunglom_nextjs_rice_market_v1';

const INITIAL_RICE_MARKET: RiceMarketVariety[] = [
  {
    key: 'RD43',
    name: 'ข้าว กข43',
    days: 100,
    priceToday: 11800,
    priceTomorrow: 12000,
    priceMin: 11200,
    priceMax: 12500,
    moistureStd: 'ความชื้นไม่เกิน 15%',
    marketNote:
      'โรงสีข้าวในพื้นที่ใกล้เคียงมีความต้องการข้าว กข43 อย่างต่อเนื่อง แนะนำจัดเตรียมบันทึกประวัติการเพาะปลูกข้าวให้ครบถ้วนเพื่อใช้ประกอบการจำหน่ายผลผลิต',
  },
  {
    key: 'KDML105',
    name: 'ข้าวขาวดอกมะลิ 105',
    days: 120,
    priceToday: 15200,
    priceTomorrow: 15450,
    priceMin: 14800,
    priceMax: 16200,
    moistureStd: 'ความชื้นไม่เกิน 15%',
    marketNote:
      'คำสั่งซื้อข้าวหอมมะลิคุณภาพสูงเพิ่มขึ้น แปลงนาที่มีบันทึกกิจกรรมการทำนาและประวัติการดูแลครบถ้วนจะได้รับราคารับซื้อในเกณฑ์สูง',
  },
  {
    key: 'RD6',
    name: 'ข้าวเหนียว กข6',
    days: 130,
    priceToday: 13500,
    priceTomorrow: 13500,
    priceMin: 13000,
    priceMax: 14000,
    moistureStd: 'ความชื้นไม่เกิน 15%',
    marketNote:
      'ราคารับซื้อในตลาดภาคเหนือทรงตัวในเกณฑ์ดี แนะนำตากลดความชื้นตามมาตรฐานก่อนนำส่งโรงสีข้าว',
  },
  {
    key: 'RD79',
    name: 'ข้าว กข79',
    days: 115,
    priceToday: 11200,
    priceTomorrow: 11350,
    priceMin: 10800,
    priceMax: 11800,
    moistureStd: 'ความชื้นไม่เกิน 15%',
    marketNote:
      'โรงสีข้าวแต่ละแห่งเปิดรับซื้อต่อเนื่อง โดยให้ความสำคัญกับเมล็ดพันธุ์บริสุทธิ์ที่ปลอดข้าวดีดและพันธุ์ปน',
  },
  {
    key: 'RICEBERRY',
    name: 'ข้าวไรซ์เบอร์รี่',
    days: 125,
    priceToday: 20500,
    priceTomorrow: 20800,
    priceMin: 19000,
    priceMax: 23000,
    moistureStd: 'ความชื้นไม่เกิน 14.5%',
    marketNote:
      'ตลาดผู้บริโภคกลุ่มรักสุขภาพมีความต้องการสูง การบันทึกประวัติการเพาะปลูกข้าวปลอดสารอย่างต่อเนื่องช่วยเพิ่มความเชื่อมั่นและมูลค่าผลผลิตได้ชัดเจน',
  },
];

const NEARBY_RICE_MILLS: NearbyRiceMill[] = [
  {
    id: 'pin-mill-01',
    name: 'โรงสีข้าวชุมชนบ้านทุ่งล้อม ม.9',
    owner: 'คณะกรรมการกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
    phone: '081-234-5601',
    lat: 18.2375,
    lng: 100.1862,
    priceRate: 'กข43: 12,000 บ./ตัน | มะลิ 105: 15,400 บ./ตัน | กข6: 13,600 บ./ตัน',
    priceUnit: 'บาท/ตัน (ความชื้นมาตรฐาน 15%)',
    memberQualityBonus: 'เพิ่มพิเศษ +200 บาท/ตัน สำหรับสมาชิกกลุ่มที่บันทึกประวัติการเพาะปลูกครบถ้วน',
    description:
      'รับซื้อเมล็ดพันธุ์และข้าวเปลือกจากสมาชิกและเกษตรกรบ้านทุ่งล้อม ม.9 พร้อมเครื่องวัดความชื้นและตาชั่งดิจิทัลมาตรฐาน',
  },
  {
    id: 'pin-mill-02',
    name: 'โรงสีเจริญผลธัญญะ (ท่ารับซื้อหลัก)',
    owner: 'นายเจริญ ธัญญะกิจ',
    phone: '089-888-7711',
    lat: 18.2412,
    lng: 100.1955,
    priceRate: 'กข43: 11,850 บ./ตัน | มะลิ 105: 15,300 บ./ตัน | กข79: 11,250 บ./ตัน',
    priceUnit: 'บาท/ตัน',
    description:
      'รับซื้อข้าวเปลือกทุกสายพันธุ์ในพื้นที่ใกล้เคียง ชำระเงินสดและโอนทันทีหน้าลาน พร้อมบริการลานตากและรถตัก เปิดทำการทุกวัน 07:00 - 18:00 น.',
  },
  {
    id: 'pin-mill-03',
    name: 'จุดรับซื้อสหกรณ์การเกษตรทุ่งล้อม',
    owner: 'สหกรณ์การเกษตรประจำตำบล',
    phone: '054-511-889',
    lat: 18.2305,
    lng: 100.185,
    priceRate: 'กข43: 11,900 บ./ตัน | ไรซ์เบอร์รี่: 20,600 บ./ตัน | กข6: 13,550 บ./ตัน',
    priceUnit: 'บาท/ตัน',
    memberQualityBonus: 'รองรับการตรวจสอบประวัติการเพาะปลูกและคุณภาพเมล็ดพันธุ์ของกลุ่ม ม.9',
    description:
      'รับซื้อข้าวเปลือกตามราคากลางและให้บริการรับฝากตากลดความชื้น เพื่อรักษามาตรฐานคุณภาพข้าวเปลือกของเกษตรกรในพื้นที่ใกล้เคียง',
  },
];

const WMO_WEATHER_MAP: Record<number, WmoWeatherInfo> = {
  0: {
    title: 'ท้องฟ้าแจ่มใส (ไม่มีฝน)',
    icon: 'sun',
    rainState: 'DRY',
    advice: 'เหมาะสมต่อการตากข้าวเปลือก ควรตรวจสอบระดับน้ำในแปลงนาเพื่อป้องกันภาวะขาดน้ำ',
  },
  1: {
    title: 'ท้องฟ้าโปร่ง แดดจัด',
    icon: 'partly-cloudy',
    rainState: 'DRY',
    advice: 'ไม่มีฝนตก เหมาะสมต่อการตากเมล็ดพันธุ์ หากฝนทิ้งช่วงควรตรวจสอบความชื้นในดิน',
  },
  2: {
    title: 'มีเมฆบางส่วน',
    icon: 'partly-cloudy',
    rainState: 'NORMAL',
    advice: 'สภาพอากาศปกติ อุณหภูมิเหมาะสมต่อการเจริญเติบโตของต้นข้าวและการตากผลผลิต',
  },
  3: {
    title: 'มีเมฆมาก',
    icon: 'cloudy',
    rainState: 'NORMAL',
    advice: 'เมฆปกคลุมช่วยลดการระเหยของน้ำในแปลงนาได้ดี',
  },
  45: {
    title: 'มีหมอกยามเช้า',
    icon: 'fog',
    rainState: 'NORMAL',
    advice: 'ความชื้นในอากาศสูง ควรเฝ้าระวังโรคเชื้อราในระยะข้าวออกรวง',
  },
  48: {
    title: 'หมอกและน้ำค้างหนาแน่น',
    icon: 'fog',
    rainState: 'NORMAL',
    advice: 'มีน้ำค้างเกาะใบข้าว ควรรอให้ใบข้าวแห้งก่อนเข้าปฏิบัติงานในแปลงนา',
  },
  51: {
    title: 'ฝนละอองโปรยปราย',
    icon: 'drizzle',
    rainState: 'RAIN',
    advice: 'มีฝนตกเล็กน้อย ควรเตรียมผ้าใบคลุมลานตากข้าวและติดตามสภาพอากาศต่อเนื่อง',
  },
  53: {
    title: 'ฝนตกปานกลาง',
    icon: 'rain',
    rainState: 'RAIN',
    advice: 'งดตากข้าวเปลือกกลางแจ้งและชะลอการสูบน้ำเข้าแปลงนา',
  },
  55: {
    title: 'ฝนตกต่อเนื่อง',
    icon: 'rain',
    rainState: 'RAIN',
    advice: 'ปริมาณน้ำฝนเพียงพอต่อแปลงนา ควรงดตากข้าวกลางแจ้ง',
  },
  61: {
    title: 'ฝนตกกระจาย',
    icon: 'rain',
    rainState: 'RAIN',
    advice: 'ตรวจสอบคันนาและร่องระบายน้ำ พร้อมจัดเก็บข้าวเปลือกเข้าที่ร่ม',
  },
  63: {
    title: 'ฝนตกปานกลางถึงหนัก',
    icon: 'rain',
    rainState: 'RAIN',
    advice: 'เฝ้าระวังน้ำล้นคันนาในแปลงที่ลุ่มและงดตากข้าวกลางแจ้ง',
  },
  65: {
    title: 'ฝนตกหนักมาก',
    icon: 'storm',
    rainState: 'HEAVY_RAIN',
    advice: 'เปิดทางระบายน้ำเพื่อป้องกันต้นข้าวจมน้ำและงดกิจกรรมกลางแจ้ง',
  },
  80: {
    title: 'ฝนฟ้าคะนองกระจาย',
    icon: 'drizzle',
    rainState: 'RAIN',
    advice: 'งดนำข้าวเปลือกออกตากและตรวจสอบร่องระบายน้ำรอบแปลง',
  },
  81: {
    title: 'ฝนฟ้าคะนองปานกลาง',
    icon: 'storm',
    rainState: 'HEAVY_RAIN',
    advice: 'ระวังลมกระโชกแรงที่อาจทำให้ต้นข้าวระยะออกรวงล้ม',
  },
  82: {
    title: 'พายุฝนฟ้าคะนองรุนแรง',
    icon: 'storm',
    rainState: 'HEAVY_RAIN',
    advice: 'ตรวจสอบร่องระบายน้ำรอบแปลงนาและงดปฏิบัติงานกลางแจ้ง',
  },
  95: {
    title: 'พายุฝนฟ้าคะนอง',
    icon: 'storm',
    rainState: 'HEAVY_RAIN',
    advice: 'งดปฏิบัติงานกลางแจ้งและป้องกันความเสียหายต่อเมล็ดพันธุ์ที่จัดเก็บ',
  },
};

function buildFallbackWeatherData(): OpenMeteoResponse {
  const today = new Date();
  const dates = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(today);
    d.setDate(today.getDate() + idx);
    return d.toISOString().slice(0, 10);
  });

  return {
    current: {
      temperature_2m: 31.4,
      relative_humidity_2m: 64,
      precipitation: 0.0,
      wind_speed_10m: 8.5,
      weather_code: 2,
    },
    daily: {
      time: dates,
      weather_code: [2, 1, 51, 61, 2, 1, 0],
      temperature_2m_max: [32, 33, 30, 29, 31, 32, 33],
      temperature_2m_min: [23, 23, 24, 23, 22, 22, 22],
      precipitation_sum: [0.0, 0.0, 3.2, 12.5, 0.5, 0.0, 0.0],
      precipitation_probability_max: [15, 20, 65, 80, 30, 10, 10],
    },
  };
}

function getWmoInfo(code: number): WmoWeatherInfo {
  return WMO_WEATHER_MAP[code] ?? WMO_WEATHER_MAP[2];
}

function formatThaiShortDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const thaiMonths = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  return `${d.getDate()} ${thaiMonths[d.getMonth()]} ${d.getFullYear() + 543}`;
}

function WeatherConditionIcon({
  type,
  className = 'h-5 w-5',
}: {
  type: WeatherIconType;
  className?: string;
}) {
  switch (type) {
    case 'sun':
      return <Sun className={`${className} text-amber-600`} />;
    case 'partly-cloudy':
      return <CloudSun className={`${className} text-amber-700`} />;
    case 'cloudy':
      return <Cloud className={`${className} text-stone-600`} />;
    case 'fog':
      return <CloudFog className={`${className} text-stone-500`} />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-sky-600`} />;
    case 'rain':
      return <CloudRain className={`${className} text-sky-700`} />;
    case 'storm':
      return <CloudLightning className={`${className} text-indigo-700`} />;
    default:
      return <CloudSun className={`${className} text-amber-700`} />;
  }
}

export default function WeatherMarketPanel({
  onNavigateTab,
  onNotify,
}: WeatherMarketPanelProps) {
  const { riceVarieties, activeActor } = useThungLom();
  const canEditPrices = ['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(
    activeActor.role
  );
  // --- Section 1 State: Rice Market Prices & In-App Edit Modal ---
  const [ricePrices, setRicePrices] = useState<RiceMarketVariety[]>(INITIAL_RICE_MARKET);
  const [priceMode, setPriceMode] = useState<'AUTO' | 'MANUAL'>('AUTO');
  const [autoPriceSync, setAutoPriceSync] = useState<boolean>(true);
  const [isSyncingPrices, setIsSyncingPrices] = useState<boolean>(false);
  const [priceSourceLabel, setPriceSourceLabel] = useState<string>('ฐานข้อมูลราคากลางกลุ่มฯ');
  const [priceUpdatedAt, setPriceUpdatedAt] = useState<string>('');

  const displayRicePrices = useMemo(() => {
    const existingCodes = new Set(ricePrices.map((p) => p.key.toUpperCase()));
    const dynamicAdditions: RiceMarketVariety[] = riceVarieties
      .filter((v) => !existingCodes.has(v.code.toUpperCase()))
      .map((v) => ({
        key: v.code.toUpperCase(),
        name: v.nameTh,
        days: v.harvestDays ?? 120,
        priceToday: 12000,
        priceTomorrow: 12100,
        priceMin: 11500,
        priceMax: 12800,
        moistureStd: 'ความชื้นไม่เกิน 15%',
        marketNote: v.description || 'สายพันธุ์ข้าวที่ได้รับการอนุมัติเพิ่มเข้าสู่ระบบกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
      }));
    return [...ricePrices, ...dynamicAdditions];
  }, [ricePrices, riceVarieties]);
  const [editingVariety, setEditingVariety] = useState<RiceMarketVariety | null>(null);
  const [editPriceToday, setEditPriceToday] = useState<string>('');
  const [editPriceTomorrow, setEditPriceTomorrow] = useState<string>('');
  const [modalError, setModalError] = useState<string>('');

  // --- Section 2 State: Open-Meteo Weather & Drought Monitor ---
  const [weatherData, setWeatherData] = useState<OpenMeteoResponse>(() =>
    buildFallbackWeatherData()
  );
  const [isLoadingWeather, setIsLoadingWeather] = useState<boolean>(false);
  const [weatherSource, setWeatherSource] = useState<'LIVE' | 'FALLBACK'>('FALLBACK');
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>('กำลังตรวจสอบข้อมูลล่าสุด...');
  const [activeSectionTab, setActiveSectionTab] = useState<'WEATHER' | 'MARKET'>('WEATHER');

  // Load saved rice prices from backend API & localStorage, with optional auto-sync every 5 minutes
  const syncRicePricesFromApi = useCallback(async (forceRefresh = false) => {
    setIsSyncingPrices(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/market/rice-prices${forceRefresh ? '?refresh=true' : ''}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          mode?: 'AUTO' | 'MANUAL';
          source_label?: string;
          updated_at?: string;
          items?: RiceMarketVariety[];
        };
        if (Array.isArray(data.items) && data.items.length > 0) {
          setRicePrices(data.items);
          setPriceMode(data.mode === 'MANUAL' ? 'MANUAL' : 'AUTO');
          if (data.source_label) setPriceSourceLabel(data.source_label);
          if (data.updated_at) setPriceUpdatedAt(data.updated_at);
          try {
            window.localStorage.setItem(PRICE_STORAGE_KEY, JSON.stringify(data.items));
          } catch {
            // Ignore storage quota errors
          }
        }
      }
    } catch {
      // Fallback to localStorage / defaults
    } finally {
      setIsSyncingPrices(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PRICE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as RiceMarketVariety[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setRicePrices(parsed);
        }
      }
    } catch {
      // Ignore storage access errors
    }
    void syncRicePricesFromApi(false);
  }, [syncRicePricesFromApi]);

  useEffect(() => {
    if (!autoPriceSync || priceMode === 'MANUAL') return;
    const timer = window.setInterval(() => {
      void syncRicePricesFromApi(true);
    }, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [autoPriceSync, priceMode, syncRicePricesFromApi]);

  // Fetch live Open-Meteo data with automatic offline fallback
  const fetchLiveRainAndDroughtStatus = useCallback(
    async (manualTrigger = false) => {
      setIsLoadingWeather(true);
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${THUNGLOM_COORDS.lat}&longitude=${THUNGLOM_COORDS.lng}&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&timezone=Asia%2FBangkok`;

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 7000);

      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as OpenMeteoResponse;
        if (!data.current || !data.daily || !Array.isArray(data.daily.time)) {
          throw new Error('Malformed Open-Meteo payload');
        }
        setWeatherData(data);
        setWeatherSource('LIVE');
        const nowStr = new Date().toLocaleTimeString('th-TH', {
          hour: '2-digit',
          minute: '2-digit',
        });
        setLastUpdatedLabel(`อัปเดตล่าสุด ${nowStr} น. (Open-Meteo ดาวเทียม)`);
        if (manualTrigger) {
          onNotify('อัปเดตข้อมูลสภาพอากาศและแนวโน้มภาวะฝนแล้งจากดาวเทียม Open-Meteo เรียบร้อยแล้ว');
        }
      } catch {
        setWeatherData(buildFallbackWeatherData());
        setWeatherSource('FALLBACK');
        const nowStr = new Date().toLocaleTimeString('th-TH', {
          hour: '2-digit',
          minute: '2-digit',
        });
        setLastUpdatedLabel(`ข้อมูลสำรองออฟไลน์ ณ เวลา ${nowStr} น.`);
        if (manualTrigger) {
          onNotify('ไม่สามารถเชื่อมต่อเครือข่าย Open-Meteo ได้ ระบบแสดงข้อมูลสำรองประจำพื้นที่บ้านทุ่งล้อม ม.9 อัตโนมัติ');
        }
      } finally {
        window.clearTimeout(timeoutId);
        setIsLoadingWeather(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    void fetchLiveRainAndDroughtStatus(false);
  }, [fetchLiveRainAndDroughtStatus]);

  // Close modal on Escape key
  useEffect(() => {
    if (!editingVariety) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingVariety(null);
        setModalError('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingVariety]);

  // --- Section 1 Handlers ---
  const openEditModal = (variety: RiceMarketVariety) => {
    if (!canEditPrices) return;
    setEditingVariety(variety);
    setEditPriceToday(String(variety.priceToday));
    setEditPriceTomorrow(String(variety.priceTomorrow));
    setModalError('');
  };

  const closeEditModal = () => {
    setEditingVariety(null);
    setModalError('');
  };

  const handleSavePriceEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditPrices || !editingVariety) return;

    const todayNum = Number.parseInt(editPriceToday, 10);
    const tomorrowNum = Number.parseInt(editPriceTomorrow, 10);

    if (
      Number.isNaN(todayNum) ||
      Number.isNaN(tomorrowNum) ||
      todayNum < 1000 ||
      todayNum > 100000 ||
      tomorrowNum < 1000 ||
      tomorrowNum > 100000
    ) {
      setModalError('กรุณาระบุราคาข้าวเปลือกให้อยู่ในช่วง 1,000 - 100,000 บาท/ตัน');
      return;
    }

    const updatedList = ricePrices.map((item) => {
      if (item.key !== editingVariety.key) return item;
      return {
        ...item,
        priceToday: todayNum,
        priceTomorrow: tomorrowNum,
        priceMin: Math.min(item.priceMin, todayNum, tomorrowNum),
        priceMax: Math.max(item.priceMax, todayNum, tomorrowNum),
      };
    });

    setRicePrices(updatedList);
    setPriceMode('MANUAL');
    setPriceSourceLabel(`ปรับราคาด้วยตนเองโดย ${activeActor.name.split(' (')[0]}`);
    try {
      window.localStorage.setItem(PRICE_STORAGE_KEY, JSON.stringify(updatedList));
    } catch {
      // Ignore storage quota errors
    }
    void fetch(`${API_BASE_URL}/api/v1/market/rice-prices`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...buildActorHeaders(activeActor),
      },
      body: JSON.stringify({ items: updatedList, mode: 'MANUAL' }),
    }).catch(() => {});

    const diff = tomorrowNum - todayNum;
    const diffSummary =
      diff > 0
        ? `ปรับขึ้น +${diff.toLocaleString()} บาท/ตัน`
        : diff < 0
        ? `ปรับลด ${diff.toLocaleString()} บาท/ตัน`
        : 'ทรงตัว';

    onNotify(
      `บันทึกข้อมูลราคา ${editingVariety.name} เรียบร้อยแล้ว (วันนี้ ฿${todayNum.toLocaleString()} / คาดการณ์วันพรุ่งนี้ ฿${tomorrowNum.toLocaleString()} • ${diffSummary})`
    );
    closeEditModal();
  };

  // --- Computed Market & Weather Metrics ---
  const marketSummary = useMemo(() => {
    const risingCount = displayRicePrices.filter((r) => r.priceTomorrow > r.priceToday).length;
    const highest = displayRicePrices.reduce(
      (best, curr) => (curr.priceTomorrow > best.priceTomorrow ? curr : best),
      displayRicePrices[0]
    );
    return { risingCount, highest };
  }, [displayRicePrices]);

  const weatherAnalysis = useMemo(() => {
    const curr = weatherData.current;
    const daily = weatherData.daily;
    const wmo = getWmoInfo(curr.weather_code);
    const rainMmToday =
      typeof curr.precipitation === 'number' && curr.precipitation > 0
        ? curr.precipitation
        : daily.precipitation_sum[0] ?? 0;
    const rainProbToday = daily.precipitation_probability_max[0] ?? 15;
    const isRaining = rainMmToday > 0.5 || rainProbToday >= 60;

    const dryDaysCount = daily.precipitation_sum.filter((mm) => mm < 1.0).length;
    const total7DayRain = daily.precipitation_sum.reduce((sum, mm) => sum + mm, 0);
    const isDroughtWatch = dryDaysCount >= 5 && curr.relative_humidity_2m < 65;

    return {
      curr,
      daily,
      wmo,
      rainMmToday,
      rainProbToday,
      isRaining,
      dryDaysCount,
      total7DayRain,
      isDroughtWatch,
    };
  }, [weatherData]);

  const modalPreviewDiff = useMemo(() => {
    const t1 = Number.parseInt(editPriceToday, 10);
    const t2 = Number.parseInt(editPriceTomorrow, 10);
    if (Number.isNaN(t1) || Number.isNaN(t2)) return null;
    return t2 - t1;
  }, [editPriceToday, editPriceTomorrow]);

  return (
    <div className="space-y-6 text-[#1c241e]">
      {/* แถบสรุปตัดสินใจเร็วกลางแปลง + สลับแท็บ อากาศ / ราคาข้าว */}
      {(() => {
        const todayRain = weatherData.daily.precipitation_sum[0] ?? 0;
        const todayProb = weatherData.daily.precipitation_probability_max[0] ?? 0;
        const canDryOrSpray = todayRain < 1 && todayProb < 40;
        return (
          <div className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-2xs space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2">
                <div className="text-[11px] font-bold text-sky-900">ฝนวันนี้</div>
                <div className="mt-0.5 text-sm font-extrabold text-sky-950">
                  {todayRain.toFixed(1)} มม. · โอกาสตก {todayProb}%
                </div>
              </div>
              <div
                className={`rounded-lg border px-3 py-2 ${
                  canDryOrSpray
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                    : 'border-amber-200 bg-amber-50/80 text-amber-950'
                }`}
              >
                <div className="text-[11px] font-bold">ตากข้าว / พ่นยาวันนี้</div>
                <div className="mt-0.5 text-sm font-extrabold">
                  {canDryOrSpray ? 'เหมาะสม (ฝนน้อย)' : 'ควรเลี่ยง (มีโอกาสฝน)'}
                </div>
              </div>
              <div
                className={`rounded-lg border px-3 py-2 ${
                  weatherAnalysis.isDroughtWatch
                    ? 'border-amber-300 bg-amber-50/90 text-amber-950'
                    : 'border-stone-200 bg-stone-50 text-stone-900'
                }`}
              >
                <div className="text-[11px] font-bold">แนวโน้ม 7 วัน</div>
                <div className="mt-0.5 text-sm font-extrabold">
                  {weatherAnalysis.isDroughtWatch
                    ? `เฝ้าระวังแล้ง (แห้ง ${weatherAnalysis.dryDaysCount} วัน)`
                    : `ฝนรวม ${weatherAnalysis.total7DayRain.toFixed(1)} มม.`}
                </div>
              </div>
            </div>
            <div className="inline-flex w-full sm:w-auto rounded-lg border border-stone-300 bg-stone-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveSectionTab('WEATHER')}
                className={`flex-1 sm:flex-initial min-h-11 sm:min-h-9 rounded-md px-3.5 py-1.5 transition ${
                  activeSectionTab === 'WEATHER'
                    ? 'bg-emerald-900 text-white shadow-2xs'
                    : 'text-stone-700 hover:bg-white'
                }`}
              >
                สภาพอากาศ & พยากรณ์ฝน
              </button>
              <button
                type="button"
                onClick={() => setActiveSectionTab('MARKET')}
                className={`flex-1 sm:flex-initial min-h-11 sm:min-h-9 rounded-md px-3.5 py-1.5 transition ${
                  activeSectionTab === 'MARKET'
                    ? 'bg-emerald-900 text-white shadow-2xs'
                    : 'text-stone-700 hover:bg-white'
                }`}
              >
                ราคาข้าว & โรงสี ({displayRicePrices.length})
              </button>
            </div>
          </div>
        );
      })()}

      {/* ===================================================================== */}
      {/* ส่วนที่ 1: แนวโน้มราคาข้าวเปลือกและเมล็ดพันธุ์ (วันนี้ และ คาดการณ์วันพรุ่งนี้) */}
      {/* ===================================================================== */}
      <section className={activeSectionTab === 'MARKET' ? 'space-y-4' : 'hidden'}>
        <div className="rounded-lg border border-[#143d18] bg-[#163d1b] p-6 text-white shadow-sm">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <TrendingUp className="h-4 w-4" />
                <span>ระบบติดตามข้อมูลตลาดรับซื้อข้าวเปลือกและเมล็ดพันธุ์ข้าว</span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                แนวโน้มราคาข้าวเปลือกและเมล็ดพันธุ์ (ราคาประจำวันนี้ และคาดการณ์วันพรุ่งนี้)
              </h2>
              <p className="max-w-3xl text-xs leading-relaxed text-emerald-100/85 sm:text-sm">
                เปรียบเทียบราคารับซื้อข้าวเปลือกทั้ง {displayRicePrices.length} สายพันธุ์หลักในพื้นที่บ้านทุ่งล้อม หมู่ที่ 9
                เพื่อประกอบการวางแผนจำหน่ายผลผลิตต่อโรงสีข้าวแต่ละแห่งได้อย่างเหมาะสม
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
              <button
                type="button"
                onClick={() => {
                  setAutoPriceSync(true);
                  setPriceMode('AUTO');
                  void syncRicePricesFromApi(true);
                  onNotify('ดึงราคารับซื้อข้าวเปลือกล่าสุดจากระบบอัตโนมัติแล้ว');
                }}
                disabled={isSyncingPrices}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncingPrices ? 'animate-spin' : ''}`} />
                <span>{isSyncingPrices ? 'กำลังดึงราคา...' : 'ดึงราคาอัตโนมัติ'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (priceMode === 'MANUAL') {
                    setPriceMode('AUTO');
                    setAutoPriceSync(true);
                    void syncRicePricesFromApi(true);
                    onNotify('สลับกลับเป็นโหมดซิงค์ราคาอัตโนมัติแล้ว');
                  } else {
                    setAutoPriceSync((p) => !p);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition ${
                  autoPriceSync && priceMode === 'AUTO'
                    ? 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100'
                    : 'border-white/20 bg-white/10 text-white/80'
                }`}
              >
                <span>{priceMode === 'MANUAL' ? 'โหมด: ปรับใส่เอง' : autoPriceSync ? 'ซิงค์อัตโนมัติ: เปิด' : 'ซิงค์อัตโนมัติ: ปิด'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('map')}
                className="inline-flex min-h-11 sm:min-h-9 items-center gap-2 rounded-md border border-white/30 bg-white/15 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-white/25"
              >
                <MapPin className="h-4 w-4" />
                <span>ดูแผนที่พิกัดโรงสีข้าว</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* แถบสรุปภาพรวมตลาดแบบ Editorial */}
          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-white/15 pt-4 sm:grid-cols-3">
            <div className="rounded-md bg-white/10 px-3.5 py-2.5">
              <span className="block text-[11px] text-emerald-100/75">
                จำนวนสายพันธุ์ที่ติดตามราคา
              </span>
              <span className="mt-0.5 block text-sm font-bold text-white">
                {displayRicePrices.length} สายพันธุ์หลักของกลุ่ม ม.9
              </span>
            </div>
            <div className="rounded-md bg-white/10 px-3.5 py-2.5">
              <span className="block text-[11px] text-emerald-100/75">
                แนวโน้มราคาคาดการณ์วันพรุ่งนี้
              </span>
              <span className="mt-0.5 block text-sm font-bold text-amber-300">
                ปรับตัวเพิ่มขึ้น {marketSummary.risingCount} จาก {displayRicePrices.length} สายพันธุ์
              </span>
            </div>
            <div className="rounded-md bg-white/10 px-3.5 py-2.5">
              <span className="block text-[11px] text-emerald-100/75">
                สายพันธุ์ที่มีราคารับซื้อสูงสุด
              </span>
              <span className="mt-0.5 block text-sm font-bold tabular-nums text-white">
                {marketSummary.highest.name} (฿{marketSummary.highest.priceTomorrow.toLocaleString()}{' '}
                / ตัน)
              </span>
            </div>
          </div>
        </div>

        {/* การ์ดราคาข้าวทุกสายพันธุ์ */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {displayRicePrices.map((variety) => {
            const diff = variety.priceTomorrow - variety.priceToday;
            const isUp = diff > 0;
            const isDown = diff < 0;

            return (
              <article
                key={variety.key}
                className="flex flex-col justify-between rounded-lg border border-[#d4d6ce] bg-white p-5 shadow-sm transition hover:border-[#9eb0a0]"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded border border-[#d6e4d8] bg-[#edf5ef] px-2 py-0.5 text-[11px] font-semibold text-[#1b5e20]">
                      <Sprout className="h-3.5 w-3.5" />
                      <span>{variety.moistureStd}</span>
                    </span>

                    {isUp && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-emerald-900">
                        <TrendingUp className="h-3 w-3" />
                        <span>พรุ่งนี้ +{diff.toLocaleString()} บ./ตัน</span>
                      </span>
                    )}
                    {isDown && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-rose-900">
                        <TrendingDown className="h-3 w-3" />
                        <span>พรุ่งนี้ {diff.toLocaleString()} บ./ตัน</span>
                      </span>
                    )}
                    {!isUp && !isDown && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                        <Minus className="h-3 w-3" />
                        <span>พรุ่งนี้ทรงตัว (0 บ.)</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-[#1c241e]">{variety.name}</h3>
                    <span className="text-[11px] text-[#5f6b61]">
                      รอบอายุการเก็บเกี่ยวเฉลี่ย {variety.days} วัน • รหัสสายพันธุ์ {variety.key}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-md border border-[#dcded6] bg-[#fafaf7] p-3">
                      <span className="block text-[11px] font-medium text-[#5f6b61]">
                        ราคาประจำวันนี้
                      </span>
                      <strong className="mt-0.5 block text-lg font-bold tabular-nums text-[#1c241e]">
                        ฿{variety.priceToday.toLocaleString()}
                      </strong>
                      <span className="text-[10px] text-[#5f6b61]">บาท / ตัน</span>
                    </div>

                    <div
                      className={`rounded-md border p-3 ${
                        isUp
                          ? 'border-emerald-300 bg-[#edf7ef]'
                          : isDown
                          ? 'border-rose-300 bg-rose-50/70'
                          : 'border-amber-300 bg-amber-50/70'
                      }`}
                    >
                      <span
                        className={`block text-[11px] font-semibold ${
                          isDown ? 'text-rose-900' : 'text-[#164a1a]'
                        }`}
                      >
                        คาดการณ์วันพรุ่งนี้
                      </span>
                      <strong
                        className={`mt-0.5 block text-lg font-bold tabular-nums ${
                          isDown ? 'text-rose-800' : 'text-[#1b5e20]'
                        }`}
                      >
                        ฿{variety.priceTomorrow.toLocaleString()}
                      </strong>
                      <span className="text-[10px] text-[#4a554c]">บาท / ตัน</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 rounded-md border border-[#ebede6] bg-[#f8f9f5] p-2.5 text-xs leading-relaxed text-[#4a554c]">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1b5e20]" />
                    <p>{variety.marketNote}</p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#e6e8e1] pt-3 text-xs">
                  <span className="tabular-nums text-[#5f6b61]">
                    ช่วงตลาด: ฿{variety.priceMin.toLocaleString()} - ฿
                    {variety.priceMax.toLocaleString()}
                  </span>
                  {canEditPrices && (
                    <button
                      type="button"
                      onClick={() => openEditModal(variety)}
                      className="inline-flex min-h-11 sm:min-h-8 items-center gap-1 rounded px-2.5 py-1 font-semibold text-[#1b5e20] transition hover:bg-[#edf5ef]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>แก้ไขราคาวันนี้/พรุ่งนี้</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* ส่วนที่ 2: สถานะฝนตกและแนวโน้มภาวะฝนแล้ง (Open-Meteo API + Fallback)   */}
      {/* ===================================================================== */}
      <section className={activeSectionTab === 'WEATHER' ? 'rounded-lg border border-[#d4d6ce] bg-white p-6 shadow-sm space-y-5' : 'hidden'}>
        <div className="flex flex-col gap-3 border-b border-[#e6e8e1] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#1b5e20]">
              <span>ระบบติดตามสภาพภูมิอากาศพื้นที่เพาะปลูกบ้านทุ่งล้อม ม.9</span>
              <span className="rounded border border-[#d6e4d8] bg-[#edf5ef] px-2 py-0.5 font-mono text-[10px] text-[#164a1a]">
                พิกัด {THUNGLOM_COORDS.lat}, {THUNGLOM_COORDS.lng}
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-[#1c241e]">
              สถานะฝนตกและแนวโน้มภาวะฝนแล้ง (ข้อมูลอุตุนิยมวิทยาดาวเทียม Open-Meteo)
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5f6b61]">
              <span
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                  weatherSource === 'LIVE'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {weatherSource === 'LIVE' ? 'เชื่อมต่อข้อมูลดาวเทียมจริง' : 'โหมดข้อมูลสำรองอัตโนมัติ'}
              </span>
              <span>•</span>
              <span>{lastUpdatedLabel}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={isLoadingWeather}
            onClick={() => void fetchLiveRainAndDroughtStatus(true)}
            className="inline-flex items-center gap-2 self-start rounded-md border border-[#c5c9be] bg-[#f8f9f5] px-3.5 py-2 text-xs font-semibold text-[#1c241e] transition hover:bg-[#ebede6] disabled:opacity-60 sm:self-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#1b5e20] ${isLoadingWeather ? 'animate-spin' : ''}`} />
            <span>{isLoadingWeather ? 'กำลังอัปเดตข้อมูล...' : 'อัปเดตสภาพอากาศล่าสุด'}</span>
          </button>
        </div>

        {/* การ์ดไฮไลท์ 2 ใบ: สถานะฝนตกวันนี้ & เฝ้าระวังภาวะฝนแล้ง */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* การ์ดที่ 1: สถานะฝนตกวันนี้ + ปริมาณน้ำฝน + คำแนะนำการตากข้าว */}
          <div
            className={`rounded-lg border p-5 space-y-3 ${
              weatherAnalysis.isRaining
                ? 'border-sky-300 bg-sky-50/70'
                : 'border-[#d4d6ce] bg-[#fafaf7]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white ${
                  weatherAnalysis.isRaining ? 'bg-sky-700' : 'bg-[#1b5e20]'
                }`}
              >
                {weatherAnalysis.isRaining ? (
                  <CloudRain className="h-3.5 w-3.5" />
                ) : (
                  <Sun className="h-3.5 w-3.5" />
                )}
                <span>
                  {weatherAnalysis.isRaining
                    ? 'สถานะฝนตก: มีโอกาสเกิดฝนตกวันนี้'
                    : 'สถานะฝนตก: วันนี้ไม่มีฝนตก'}
                </span>
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-black/10 bg-white">
                <WeatherConditionIcon type={weatherAnalysis.wmo.icon} className="h-6 w-6" />
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-[#1c241e]">
                {weatherAnalysis.wmo.title} (โอกาสเกิดฝนร้อยละ {weatherAnalysis.rainProbToday})
              </h3>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#3d473f]">
                <span className="inline-flex items-center gap-1.5 rounded border border-black/10 bg-white px-2.5 py-1 font-medium tabular-nums">
                  <Droplets className="h-3.5 w-3.5 text-sky-700" />
                  <span>
                    ปริมาณน้ำฝนวันนี้: <strong>{weatherAnalysis.rainMmToday.toFixed(1)} มม.</strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded border border-black/10 bg-white px-2.5 py-1 font-medium tabular-nums">
                  <Wind className="h-3.5 w-3.5 text-stone-600" />
                  <span>
                    ความเร็วลม: <strong>{weatherAnalysis.curr.wind_speed_10m.toFixed(1)} กม./ชม.</strong>
                  </span>
                </span>
              </div>
            </div>

            <div className="rounded-md border border-black/10 bg-white/90 p-3 text-xs leading-relaxed text-[#3d473f]">
              <strong className="text-[#1c241e]">คำแนะนำการตากข้าวและการจัดการแปลง: </strong>
              {weatherAnalysis.isRaining
                ? 'ควรงดตากข้าวเปลือกกลางแจ้ง จัดเตรียมผ้าใบคลุมเมล็ดพันธุ์ และตรวจสอบร่องระบายน้ำในแปลงนาให้ระบายน้ำได้สะดวก'
                : 'สภาพอากาศโปร่งและปริมาณฝนต่ำ เหมาะสมต่อการตากลดความชื้นเมล็ดพันธุ์ข้าวเปลือก รวมถึงการขนส่งผลผลิตไปจำหน่าย ณ โรงสีข้าว'}
            </div>
          </div>

          {/* การ์ดที่ 2: สถานะเฝ้าระวังภาวะฝนแล้ง + ความชื้นสัมพัทธ์ + อุณหภูมิ */}
          <div
            className={`rounded-lg border p-5 space-y-3 ${
              weatherAnalysis.isDroughtWatch
                ? 'border-amber-300 bg-amber-50/75'
                : 'border-emerald-200 bg-[#edf5ef]/75'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white ${
                  weatherAnalysis.isDroughtWatch ? 'bg-amber-700' : 'bg-[#1b5e20]'
                }`}
              >
                {weatherAnalysis.isDroughtWatch ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                <span>
                  {weatherAnalysis.isDroughtWatch
                    ? 'สถานะภาวะฝนแล้ง: เฝ้าระวังฝนทิ้งช่วง'
                    : 'สถานะภาวะฝนแล้ง: ปกติ (ความชื้นเพียงพอ)'}
                </span>
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-black/10 bg-white">
                {weatherAnalysis.isDroughtWatch ? (
                  <Thermometer className="h-6 w-6 text-amber-700" />
                ) : (
                  <Sprout className="h-6 w-6 text-[#1b5e20]" />
                )}
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-[#1c241e]">
                {weatherAnalysis.isDroughtWatch
                  ? `เฝ้าระวังภาวะฝนแล้ง (คาดการณ์ ${weatherAnalysis.dryDaysCount} วันใน 7 วันนี้ไม่มีฝน)`
                  : `สมดุลความชื้นในพื้นที่อยู่ในเกณฑ์ปกติ (ฝนสะสม 7 วัน ${weatherAnalysis.total7DayRain.toFixed(1)} มม.)`}
              </h3>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#3d473f]">
                <span className="inline-flex items-center gap-1.5 rounded border border-black/10 bg-white px-2.5 py-1 font-medium tabular-nums">
                  <Droplets className="h-3.5 w-3.5 text-emerald-700" />
                  <span>
                    ความชื้นสัมพัทธ์: <strong>{Math.round(weatherAnalysis.curr.relative_humidity_2m)}%</strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded border border-black/10 bg-white px-2.5 py-1 font-medium tabular-nums">
                  <Thermometer className="h-3.5 w-3.5 text-amber-700" />
                  <span>
                    อุณหภูมิปัจจุบัน: <strong>{weatherAnalysis.curr.temperature_2m.toFixed(1)} °C</strong>
                  </span>
                </span>
              </div>
            </div>

            <div className="rounded-md border border-black/10 bg-white/90 p-3 text-xs leading-relaxed text-[#3d473f]">
              <strong className="text-[#1c241e]">คำแนะนำการบริหารจัดการน้ำ: </strong>
              {weatherAnalysis.isDroughtWatch
                ? 'แปลงนาที่อยู่ในระยะแตกกอหรือระยะตั้งท้องออกรวงควรตรวจสอบระดับน้ำในแปลงอย่างใกล้ชิด และวางแผนสูบน้ำเสริมจากคลองส่งน้ำ'
                : 'ความชื้นสัมพัทธ์และปริมาณน้ำฝนสะสมตลอด 7 วันอยู่ในเกณฑ์เพียงพอต่อการเจริญเติบโตของต้นข้าวในทุกช่วงอายุ'}
            </div>
          </div>
        </div>

        {/* ตารางพยากรณ์สภาพอากาศล่วงหน้า 7 วัน */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#1c241e]">
              <Calendar className="h-4 w-4 text-[#1b5e20]" />
              <span>ตารางพยากรณ์ปริมาณน้ำฝนและแนวโน้มภาวะฝนแล้งล่วงหน้า 7 วัน</span>
            </h3>
            <span className="text-xs text-[#5f6b61]">เขตเวลาเอเชีย/กรุงเทพมหานคร (ICT)</span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#d4d6ce]">
            <table className="min-w-full divide-y divide-[#e6e8e1] text-left text-xs">
              <thead className="bg-[#f4f5f0] text-[#3d473f]">
                <tr>
                  <th className="px-4 py-3 font-bold">วันที่</th>
                  <th className="px-4 py-3 font-bold">ลักษณะอากาศ</th>
                  <th className="px-4 py-3 font-bold">สถานะฝน / ความแห้งแล้ง</th>
                  <th className="px-4 py-3 text-right font-bold">โอกาสเกิดฝน</th>
                  <th className="px-4 py-3 text-right font-bold">ฝนสะสม (มม.)</th>
                  <th className="px-4 py-3 text-right font-bold">อุณหภูมิต่ำสุด - สูงสุด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebede6] bg-white">
                {weatherAnalysis.daily.time.slice(0, 7).map((dateStr, idx) => {
                  const code = weatherAnalysis.daily.weather_code[idx] ?? 2;
                  const info = getWmoInfo(code);
                  const prob = weatherAnalysis.daily.precipitation_probability_max[idx] ?? 0;
                  const sumMm = weatherAnalysis.daily.precipitation_sum[idx] ?? 0;
                  const tMin = Math.round(weatherAnalysis.daily.temperature_2m_min[idx] ?? 22);
                  const tMax = Math.round(weatherAnalysis.daily.temperature_2m_max[idx] ?? 32);
                  const dayLabel =
                    idx === 0
                      ? 'วันนี้'
                      : idx === 1
                      ? 'พรุ่งนี้'
                      : formatThaiShortDate(dateStr);

                  const isHeavyOrRain = sumMm >= 5 || prob >= 60;
                  const isLightRain = !isHeavyOrRain && (sumMm > 0 || prob >= 35);

                  return (
                    <tr
                      key={dateStr}
                      className={idx === 0 ? 'bg-[#f4f9f5]' : 'hover:bg-[#fafaf7]'}
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-bold text-[#1c241e]">
                        <div>{dayLabel}</div>
                        {idx <= 1 && (
                          <div className="text-[11px] font-normal text-[#5f6b61]">
                            {formatThaiShortDate(dateStr)}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-2">
                          <WeatherConditionIcon type={info.icon} className="h-4 w-4 shrink-0" />
                          <span className="font-medium text-[#1c241e]">{info.title}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {isHeavyOrRain ? (
                          <span className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-900">
                            <CloudRain className="h-3 w-3" />
                            <span>มีฝนตก</span>
                          </span>
                        ) : isLightRain ? (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                            <CloudDrizzle className="h-3 w-3" />
                            <span>ฝนบางส่วน</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                            <Sun className="h-3 w-3" />
                            <span>แห้ง / ไม่มีฝน</span>
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-[#1c241e]">
                        {prob}%
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-[#1c241e]">
                        {sumMm.toFixed(1)} มม.
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-[#3d473f]">
                        {tMin}°C – <strong>{tMax}°C</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* ส่วนที่ 3: เปรียบเทียบราคารับซื้อของโรงสีข้าวแต่ละแห่งในพื้นที่ใกล้เคียง   */}
      {/* ===================================================================== */}
      <section className={activeSectionTab === 'MARKET' ? 'rounded-lg border border-[#d4d6ce] bg-white p-6 shadow-sm space-y-4' : 'hidden'}>
        <div className="flex flex-col gap-3 border-b border-[#e6e8e1] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#1b5e20]">
              <Building2 className="h-3.5 w-3.5" />
              <span>ข้อมูลเครือข่ายรับซื้อผลผลิตในพื้นที่ใกล้เคียง</span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-[#1c241e]">
              เปรียบเทียบราคารับซื้อของโรงสีข้าวแต่ละแห่งในพื้นที่ใกล้เคียง
            </h2>
            <p className="mt-0.5 text-xs text-[#5f6b61]">
              แสดงข้อมูลโรงสีข้าวแต่ละแห่งที่ปักหมุดไว้ในระบบ พร้อมเงื่อนไขราคารับซื้อสำหรับสมาชิกที่มีบันทึกประวัติการเพาะปลูกข้าวครบถ้วน
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('map')}
            className="inline-flex items-center gap-2 self-start rounded-md border border-[#1b5e20] bg-[#edf5ef] px-3.5 py-2 text-xs font-bold text-[#1b5e20] transition hover:bg-[#dfeee2] sm:self-auto"
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>เปิดแผนที่พิกัดโรงสีข้าว</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-3">
          {NEARBY_RICE_MILLS.map((mill) => (
            <article
              key={mill.id}
              className="flex flex-col justify-between gap-4 rounded-lg border border-[#dcded6] bg-[#fafaf7] p-4 transition hover:border-[#b5c2b6] lg:flex-row lg:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded bg-[#1b5e20] px-2 py-0.5 text-[10px] font-bold text-white">
                    <Building2 className="h-3 w-3" />
                    <span>โรงสีข้าว</span>
                  </span>
                  <h3 className="text-sm font-bold text-[#1c241e]">{mill.name}</h3>
                  <a
                    href={`tel:${mill.phone.replace(/[^0-9+]/g, '')}`}
                    className="inline-flex min-h-11 sm:min-h-0 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>โทร. {mill.phone}</span>
                  </a>
                </div>

                <div className="text-xs font-bold text-amber-800">
                  อัตราการรับซื้อ: {mill.priceRate}{' '}
                  <span className="font-normal text-[#5f6b61]">({mill.priceUnit})</span>
                </div>

                {mill.memberQualityBonus && (
                  <div className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>{mill.memberQualityBonus}</span>
                  </div>
                )}

                <p className="text-xs leading-relaxed text-[#4a554c]">{mill.description}</p>
                <div className="text-[11px] font-mono text-[#5f6b61]">
                  ผู้รับผิดชอบ: {mill.owner} • พิกัดภูมิศาสตร์: {mill.lat.toFixed(4)},{' '}
                  {mill.lng.toFixed(4)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigateTab('map')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#c5c9be] bg-white px-3 py-2 text-xs font-semibold text-[#1c241e] transition hover:bg-[#f1f3ec]"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#1b5e20]" />
                  <span>ดูพิกัดบนแผนที่</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* In-App Modal: แก้ไขราคาประจำวันนี้ และ คาดการณ์วันพรุ่งนี้ (ไม่ใช้ prompt) */}
      {/* ===================================================================== */}
      {editingVariety && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c241e]/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-edit-rice-price-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeEditModal();
          }}
        >
          <div className="w-full max-w-md rounded-lg border border-[#d4d6ce] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#e6e8e1] pb-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1b5e20]">
                  ปรับปรุงข้อมูลราคาตลาดรับซื้อข้าวเปลือก
                </span>
                <h3
                  id="modal-edit-rice-price-title"
                  className="mt-0.5 text-base font-bold text-[#1c241e]"
                >
                  แก้ไขราคา: {editingVariety.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                aria-label="ปิดหน้าต่างแก้ไขราคา"
                className="rounded-md border border-[#d4d6ce] bg-[#f8f9f5] p-1.5 text-[#4a554c] transition hover:bg-[#ebede6] hover:text-[#1c241e]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSavePriceEdit} className="space-y-4">
              <div>
                <label
                  htmlFor="edit-price-today-input"
                  className="block text-xs font-bold text-[#3d473f]"
                >
                  ราคาประจำวันนี้ (บาท/ตัน)
                </label>
                <Input
                  id="edit-price-today-input"
                  type="number"
                  required
                  min={1000}
                  max={100000}
                  step={1}
                  value={editPriceToday}
                  onChange={(e) => {
                    setEditPriceToday(e.target.value);
                    setModalError('');
                  }}
                  className="mt-1.5 w-full rounded-md border border-[#c5c9be] bg-[#fafaf7] px-3 py-2 text-sm font-bold tabular-nums text-[#1c241e] focus:border-[#1b5e20] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-price-tomorrow-input"
                  className="block text-xs font-bold text-[#3d473f]"
                >
                  ราคาคาดการณ์วันพรุ่งนี้ (บาท/ตัน)
                </label>
                <Input
                  id="edit-price-tomorrow-input"
                  type="number"
                  required
                  min={1000}
                  max={100000}
                  step={1}
                  value={editPriceTomorrow}
                  onChange={(e) => {
                    setEditPriceTomorrow(e.target.value);
                    setModalError('');
                  }}
                  className="mt-1.5 w-full rounded-md border border-[#c5c9be] bg-[#fafaf7] px-3 py-2 text-sm font-bold tabular-nums text-[#1c241e] focus:border-[#1b5e20] focus:bg-white focus:outline-none"
                />
              </div>

              {modalPreviewDiff !== null && (
                <div className="flex items-center justify-between rounded-md border border-[#e6e8e1] bg-[#f8f9f5] px-3 py-2 text-xs">
                  <span className="text-[#4a554c]">ส่วนต่างคาดการณ์วันพรุ่งนี้:</span>
                  <span
                    className={`font-bold tabular-nums ${
                      modalPreviewDiff > 0
                        ? 'text-emerald-800'
                        : modalPreviewDiff < 0
                        ? 'text-rose-800'
                        : 'text-stone-700'
                    }`}
                  >
                    {modalPreviewDiff > 0
                      ? `+${modalPreviewDiff.toLocaleString()} บาท/ตัน (ปรับขึ้น)`
                      : modalPreviewDiff < 0
                      ? `${modalPreviewDiff.toLocaleString()} บาท/ตัน (ปรับลด)`
                      : '0 บาท/ตัน (ทรงตัว)'}
                  </span>
                </div>
              )}

              {modalError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {modalError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-[#e6e8e1] pt-3">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="rounded-md border border-[#c5c9be] bg-white px-4 py-2 text-xs font-semibold text-[#3d473f] transition hover:bg-[#f4f5f0]"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[#1b5e20] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#144718]"
                >
                  บันทึกราคา
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
