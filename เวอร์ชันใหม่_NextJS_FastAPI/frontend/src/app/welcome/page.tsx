'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  CloudRain,
  Compass,
  Layers,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Sprout,
  Tractor,
  Users,
} from 'lucide-react';

const WelcomeMapShowcase = dynamic(
  () => import('../../components/WelcomeMapShowcase'),
  {
    ssr: false,
    loading: () => (
      <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
        <div className="flex h-[460px] items-center justify-center rounded-t-3xl border border-white/15 bg-[#111214] text-sm text-zinc-400">
          กำลังโหลดแผนที่ดาวเทียม 3 มิติ...
        </div>
      </div>
    ),
  }
);

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const TRUST_BADGES = [
  'GIS ดาวเทียม',
  'Open-Meteo พยากรณ์ฝน',
  'Supabase Cloud',
  'กข43 & หอมมะลิ 105',
  'GPS พิกัดแปลงจริง',
];

const ABOUT_CARDS = [
  {
    title: 'ชัดเจนกว่าสมุดจดเดิม',
    desc: 'รวมพิกัดแปลงนาจริง พันธุ์ข้าว ขนาดไร่-งาน-ตร.ว. และหมุดโรงสี-รถไถ-รถดูดข้าวไว้ในแผนที่ดาวเทียมเดียว',
    icon: Compass,
  },
  {
    title: 'สร้างเพื่อเกษตรกรหน้างานจริง',
    desc: 'บันทึกกิจกรรม 4 ระยะ ปฏิทินรายเดือน แจ้งเตือนงานล่วงหน้า 7 วัน พร้อมพยากรณ์ฝนตก-ฝนแล้งจากดาวเทียม',
    icon: CalendarDays,
  },
  {
    title: 'โปร่งใสและตรวจสอบได้',
    desc: 'ตั้งค่าความเป็นส่วนตัว 3 ระดับ มีประวัติแก้ไขแปลงย้อนกลับได้ และระบบคัดกรองแจ้งปัญหา 5 ขั้นตอน',
    icon: ShieldCheck,
  },
];

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'ปักหมุดและวาดขอบเขตแปลงนา',
    desc: 'ดึงพิกัดจาก GPS หรือ Google Maps วาดกรอบแปลงจริง พร้อมตัวเลือกล็อกขนาดไร่/งาน/ตร.ว. โดยกรอบไม่เพี้ยน',
    icon: MapPin,
  },
  {
    step: '02',
    title: 'บันทึกทำนาและดูปฏิทินฝนตก-ฝนแล้ง',
    desc: 'จัดเก็บเป็นแฟ้มแปลงนา เชื่อมหลายแปลงเข้าด้วยกัน และสลับดูปฏิทินรายเดือนพร้อมข้อมูลฝนล่วงหน้า',
    icon: CloudRain,
  },
  {
    step: '03',
    title: 'แจ้งปัญหา 5 ระยะและเชื่อมบริการชุมชน',
    desc: 'รายงานโรคพืช/ขอรับต้นกล้า ส่งต่อประธาน-รองประธานอัตโนมัติ พร้อมค้นหาโรงสีและรถเกี่ยวใกล้แปลง',
    icon: Tractor,
  },
];

const STATS_ITEMS = [
  {
    value: '7+',
    label: 'แปลงนาหลักในหมู่บ้าน',
    sub: 'ครอบคลุมพื้นที่ปลูกเมล็ดพันธุ์ ม.9',
  },
  {
    value: '100%',
    label: 'พิกัดดาวเทียมและ GPS จริง',
    sub: 'คำนวณไร่-งาน-ตร.ว. อัตโนมัติ',
  },
  {
    value: '5 ระยะ',
    label: 'ขั้นตอนคัดกรองแจ้งปัญหา',
    sub: 'ส่งต่อประธาน-รองประธานตรวจสอบ',
  },
  {
    value: '7 วัน',
    label: 'แจ้งเตือนงานทำนาล่วงหน้า',
    sub: 'คู่กับพยากรณ์ฝน Open-Meteo',
  },
];

const COMMUNITY_VOICES = [
  {
    quote:
      'เมื่อก่อนต้องเปิดสมุดจดหลายเล่ม ตอนนี้เปิดแผนที่ก็เห็นครบทั้งแปลงสมาชิก พันธุ์ข้าว และคิวรถไถ-โรงสีในหมู่บ้าน',
    name: 'นายอานุก',
    role: 'ประธานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
  },
  {
    quote:
      'ระบบแจ้งปัญหา 5 ขั้นตอนช่วยให้รู้ทันทีว่าแปลงไหนพบโรคใบไหม้หรือขอรับต้นกล้า และติดตามผลแก้ไขได้จนจบ',
    name: 'นายวัชรา เดชอุปการ',
    role: 'รองประธานกลุ่มฯ',
  },
  {
    quote:
      'ใช้ปฏิทินดูงานทำนาคู่กับพยากรณ์ฝนตก-ฝนแล้ง ทำให้วางแผนตากเมล็ดพันธุ์และใส่ปุ๋ยได้แม่นยำขึ้นมาก',
    name: 'นางสาวดวงใจ ทุ่งล้อม',
    role: 'เกษตรกรเครือข่าย',
  },
];

export default function WelcomeIndexPage() {
  const prefersReducedMotion = useReducedMotion();
  const [voiceIndex, setVoiceIndex] = useState<number>(0);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  const revealProps = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5, delay, ease: EASE_OUT_EXPO },
        };

  const inViewProps = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 22 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.18 },
          transition: { duration: 0.48, delay, ease: EASE_OUT_EXPO },
        };

  const activeVoice = COMMUNITY_VOICES[voiceIndex];

  return (
    <div className="min-h-screen bg-[#0a0a0b] text-zinc-100 selection:bg-[#d4f43c] selection:text-zinc-950">
      {/* Scroll progress bar */}
      <motion.div
        style={{ scaleX }}
        className="fixed top-0 left-0 right-0 z-50 h-[2px] origin-left bg-[#d4f43c]"
      />

      {/* ============================================================
          SECTION 1: ZENFLO-STYLE BRIGHT SKY + ROLLING HILLS HERO
          Fades smoothly at the bottom into #0a0a0b dark canvas
         ============================================================ */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#edf3f7] via-[#f6efe2] to-[#d9e4c7] text-zinc-950">
        {/* Rolling green hills SVG backdrop (like ZenFlo's meadow horizon) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[54%] overflow-hidden">
          <svg
            viewBox="0 0 1440 520"
            preserveAspectRatio="none"
            className="h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="hillBack" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#9eb37c" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#5c7542" stopOpacity="0.95" />
              </linearGradient>
              <linearGradient id="hillFront" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#708d4d" />
                <stop offset="65%" stopColor="#354724" />
                <stop offset="100%" stopColor="#0a0a0b" />
              </linearGradient>
            </defs>
            <path
              d="M0,190 C280,95 540,210 860,150 C1120,100 1300,145 1440,120 L1440,520 L0,520 Z"
              fill="url(#hillBack)"
            />
            <path
              d="M0,245 C320,175 640,285 980,210 C1200,165 1340,210 1440,195 L1440,520 L0,520 Z"
              fill="url(#hillFront)"
            />
          </svg>
          {/* Smooth fade into #0a0a0b */}
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent via-[#0a0a0b]/85 to-[#0a0a0b]" />
        </div>

        {/* Minimal Top Navbar */}
        <header className="relative z-20 w-full border-b border-zinc-950/10 bg-[#edf3f7]/80 backdrop-blur-md transition-colors dark:border-white/10">
          <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link href="/welcome" className="group flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-zinc-950/15 bg-white shadow-sm transition group-hover:scale-105 dark:border-white/15 dark:bg-[#0f1411]">
                <img
                  src="/images/thunglom-logo.jpg"
                  alt="โลโก้กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9"
                  className="h-full w-full object-cover dark:hidden"
                />
                <img
                  src="/images/thunglom-logo-dark.jpg"
                  alt="โลโก้กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 (ดาร์กโหมด)"
                  className="hidden h-full w-full object-cover dark:block"
                />
              </span>
              <span className="text-base font-bold tracking-normal text-zinc-950 dark:text-zinc-50">
                ทุ่งล้อม ม.9
              </span>
            </Link>

            <nav className="hidden items-center gap-7 text-sm font-medium text-zinc-800 dark:text-zinc-200 md:flex">
              <a
                href="#about"
                className="transition hover:text-zinc-950 dark:hover:text-white"
              >
                เกี่ยวกับระบบ
              </a>
              <a
                href="#problem"
                className="transition hover:text-zinc-950 dark:hover:text-white"
              >
                ปัญหาเดิม
              </a>
              <a
                href="#features"
                className="transition hover:text-zinc-950 dark:hover:text-white"
              >
                ฟีเจอร์หลัก
              </a>
              <a
                href="#process"
                className="transition hover:text-zinc-950 dark:hover:text-white"
              >
                ขั้นตอนใช้งาน
              </a>
              <a
                href="#stats"
                className="transition hover:text-zinc-950 dark:hover:text-white"
              >
                ข้อมูลกลุ่ม
              </a>
            </nav>

            <div className="flex items-center gap-2.5">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-zinc-800 dark:bg-[#d4f43c] dark:text-zinc-950 dark:hover:brightness-95"
              >
                เข้าสู่ระบบ
              </Link>
            </div>
          </div>
        </header>

        {/* Centered Hero Copy */}
        <div className="relative z-10 mx-auto max-w-4xl px-4 pt-12 pb-10 text-center sm:px-6 sm:pt-16">
          <motion.h1
            {...revealProps(0.03)}
            className="mx-auto max-w-4xl text-3xl font-semibold leading-[1.32] tracking-normal text-zinc-950 sm:text-5xl sm:leading-[1.28] lg:text-[60px] lg:leading-[1.28]"
          >
            จัดการกลุ่มเมล็ดพันธุ์ข้าว
            <br />
            ด้วยแผนที่ดาวเทียมอัจฉริยะ.
          </motion.h1>

          <motion.p
            {...revealProps(0.1)}
            className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-zinc-700 sm:text-base"
          >
            ระบบสารสนเทศการรับแจ้งปัญหาการทำนาและบริการชุมชน บ้านทุ่งล้อม ม.9
            รวมพิกัดแปลงนาจริง ปฏิทินทำนา พยากรณ์ฝน และบริการชุมชนไว้ในหน้าเดียว
          </motion.p>

          <motion.div
            {...revealProps(0.16)}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-black/15 transition hover:bg-zinc-800"
            >
              <Sparkles className="h-4 w-4 text-[#d4f43c]" />
              เข้าสู่ระบบ / เริ่มใช้งาน
            </Link>
          </motion.div>
        </div>

        {/* Interactive 3D-Tilted Live Map Showcase (Image-2 style inside ZenFlo Frame) */}
        <WelcomeMapShowcase />
      </section>

      {/* ============================================================
          SECTION 2: TRUST / TECH STRIP
         ============================================================ */}
      <section className="border-b border-white/10 bg-[#0a0a0b] py-10">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
          <p className="text-xs font-medium tracking-wide text-zinc-500">
            ขับเคลื่อนข้อมูลพื้นที่จริงของกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-6 sm:gap-12">
            {TRUST_BADGES.map((badge) => (
              <span
                key={badge}
                className="text-sm font-semibold tracking-tight text-zinc-500 transition hover:text-zinc-300"
              >
                {badge}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 3: ABOUT (เกี่ยวกับระบบ)
         ============================================================ */}
      <section id="about" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <motion.div {...inViewProps()} className="max-w-3xl">
          <span className="inline-flex items-center rounded-full border border-[#d4f43c]/40 bg-[#d4f43c]/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-[#d4f43c] uppercase">
            ABOUT • เกี่ยวกับระบบ
          </span>
          <h2 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
            เราสร้างระบบนี้ขึ้นมา เพราะการจัดการแปลงนาไม่ควรยุ่งยาก.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-zinc-400 sm:text-base">
            เกษตรกรและคณะกรรมการกลุ่มมีข้อมูลครบอยู่แล้ว ทั้งพิกัดแปลง ปริมาณเมล็ดพันธุ์
            และคิวรถไถ-โรงสี แต่กระจัดกระจายอยู่ในสมุดจดและแชท ระบบนี้จึงรวบรวมทุกอย่างให้ตัดสินใจได้ทันที
          </p>
        </motion.div>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {ABOUT_CARDS.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.title}
                {...inViewProps(idx * 0.06)}
                whileHover={prefersReducedMotion ? undefined : { y: -4 }}
                className="rounded-3xl border border-white/10 bg-[#111214] p-7 transition hover:border-white/20"
              >
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-[#d4f43c]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-white">{card.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                  {card.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ============================================================
          SECTION 4: PROBLEM (ปัญหาเดิม)
         ============================================================ */}
      <section
        id="problem"
        className="border-t border-white/10 bg-[#0d0e10] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div {...inViewProps()} className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center rounded-full border border-[#d4f43c]/40 bg-[#d4f43c]/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-[#d4f43c] uppercase">
              PROBLEM • ปัญหาที่พบ
            </span>
            <h2 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
              ข้อมูลมีอยู่ทุกที่.
              <br />
              แต่การตัดสินใจยังช้า.
            </h2>
            <p className="mt-4 text-sm text-zinc-400 sm:text-base">
              เมื่อข้อมูลแปลงนา สมุดจด และรายงานปัญหาแยกกันอยู่ การติดตามผลผลิตและช่วยเหลือสมาชิกจึงล่าช้า
            </p>
          </motion.div>

          <motion.div
            {...inViewProps(0.1)}
            className="mt-12 grid items-center gap-8 rounded-3xl border border-white/10 bg-[#111214] p-6 sm:p-10 lg:grid-cols-2"
          >
            <div>
              <h3 className="text-2xl font-bold text-white">
                สมุดจด แชทกลุ่ม และพิกัดแปลงแยกกันอยู่
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                เอกสารกระดาษ เอกสารสิทธิ์ และภาพถ่ายในไลน์ไม่เชื่อมกัน ทำให้ไม่เห็นภาพรวมพื้นที่ปลูก
                หรือตรวจสอบย้อนหลังได้ยากเมื่อเกิดโรคพืชหรือภัยแล้ง
              </p>
              <div className="mt-6 space-y-2.5 text-sm text-zinc-300">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#d4f43c]" />
                  <span>รวมทุกแปลงสมาชิกและจุดบริการไว้ในแผนที่เดียว</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#d4f43c]" />
                  <span>มีแฟ้มบันทึกและปฏิทินฝนตก-ฝนแล้งคู่กันอัตโนมัติ</span>
                </div>
              </div>
            </div>

            {/* Miniature UI Preview Card */}
            <div className="rounded-2xl border border-white/10 bg-[#181a1d] p-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-xs font-semibold text-white">
                  ตัวอย่างการรวมข้อมูลแปลงนา
                </span>
                <span className="rounded-full bg-[#d4f43c]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#d4f43c]">
                  เชื่อมฐานข้อมูลจริง
                </span>
              </div>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-white">แปลงนา กข43 (ตัวอย่าง)</p>
                    <p className="text-[11px] text-zinc-400">4 ไร่ 2 งาน • พิกัดดาวเทียมพร้อม</p>
                  </div>
                  <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                    เปิดเผย
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-white">พยากรณ์ฝน 7 วันล่วงหน้า</p>
                    <p className="text-[11px] text-zinc-400">แจ้งเตือนวันตากเมล็ดพันธุ์อัตโนมัติ</p>
                  </div>
                  <span className="rounded-lg bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-300">
                    Open-Meteo
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ============================================================
          SECTION 5: FEATURES (ฟีเจอร์หลัก — 2x2 BENTO GRID)
         ============================================================ */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <motion.div {...inViewProps()} className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-[#d4f43c]/40 bg-[#d4f43c]/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-[#d4f43c] uppercase">
            FEATURES • ฟีเจอร์หลัก
          </span>
          <h2 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            ครบทุกงานกลุ่มเมล็ดพันธุ์ในระบบเดียว
          </h2>
          <p className="mt-4 text-sm text-zinc-400 sm:text-base">
            ออกแบบให้ใช้งานง่ายทั้งบนมือถือกลางทุ่งนาและคอมพิวเตอร์ที่ทำการกลุ่ม
          </p>
        </motion.div>

        <div className="mt-12 grid gap-4 md:grid-cols-2">
          {/* Feature 1 */}
          <motion.div
            {...inViewProps(0.04)}
            className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#111214] p-7"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-[#d4f43c]">
                  <Layers className="h-5 w-5" />
                </span>
              </div>
              <h3 className="mt-5 text-xl font-bold text-white">
                แผนที่ดาวเทียม & วาดขอบเขตแปลง
              </h3>
              <p className="mt-2 text-sm text-zinc-400">
                ปักหมุดพิกัด GPS วาดขอบเขตแปลงนา ล็อกขนาดไร่-งาน-ตร.ว. และค้นหาหมุดโรงสี-รถไถใกล้แปลงได้ทันที
              </p>
            </div>
            <div className="mt-6 rounded-2xl border border-white/10 bg-[#181a1d] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">ขอบเขตแปลงสมาชิก</span>
                <span className="font-semibold text-[#d4f43c]">4 ไร่ 2 งาน 15 ตร.ว.</span>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-3/4 rounded-full bg-[#d4f43c]" />
              </div>
            </div>
          </motion.div>

          {/* Feature 2 */}
          <motion.div
            {...inViewProps(0.08)}
            className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#111214] p-7"
          >
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-[#d4f43c]">
                <CloudRain className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-xl font-bold text-white">
                ปฏิทินทำนา & พยากรณ์ฝน Open-Meteo
              </h3>
              <p className="mt-2 text-sm text-zinc-400">
                จัดเก็บเป็นแฟ้มแปลงนา เชื่อมหลายแปลงเข้าด้วยกัน และสลับดูปฏิทินรายเดือนพร้อมพยากรณ์ฝนตก-ฝนแล้ง
              </p>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-[#181a1d] p-4 text-center text-xs">
              <div className="rounded-xl bg-black/30 p-2.5">
                <p className="text-zinc-400">วันนี้</p>
                <p className="mt-1 font-bold text-white">31°C</p>
              </div>
              <div className="rounded-xl border border-[#d4f43c]/30 bg-[#d4f43c]/10 p-2.5">
                <p className="text-[#d4f43c]">พรุ่งนี้</p>
                <p className="mt-1 font-bold text-white">ฝน 12 มม.</p>
              </div>
              <div className="rounded-xl bg-black/30 p-2.5">
                <p className="text-zinc-400">มะรืน</p>
                <p className="mt-1 font-bold text-white">โปร่ง 29°C</p>
              </div>
            </div>
          </motion.div>

          {/* Feature 3 */}
          <motion.div
            {...inViewProps(0.12)}
            className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#111214] p-7"
          >
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-[#d4f43c]">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-xl font-bold text-white">
                แจ้งปัญหา 5 ระยะ & ติดตามผล
              </h3>
              <p className="mt-2 text-sm text-zinc-400">
                รายงานโรคพืช ศัตรูพืช หรือขอรับต้นกล้าพร้อมพิกัดจุดแดงบนแผนที่ ส่งต่อประธาน-รองประธานอัตโนมัติ
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#181a1d] p-4 text-[11px]">
              <span className="rounded-lg bg-[#d4f43c]/15 px-2.5 py-1 font-semibold text-[#d4f43c]">
                1. รับแจ้ง
              </span>
              <span className="text-zinc-600">→</span>
              <span className="rounded-lg bg-white/10 px-2.5 py-1 text-zinc-200">
                3. ประธานตรวจ
              </span>
              <span className="text-zinc-600">→</span>
              <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-300">
                5. แก้ไขเสร็จ
              </span>
            </div>
          </motion.div>

          {/* Feature 4 */}
          <motion.div
            {...inViewProps(0.16)}
            className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#111214] p-7"
          >
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-[#d4f43c]">
                <Lock className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-xl font-bold text-white">
                ทำเนียบสมาชิก & ความเป็นส่วนตัว 3 ระดับ
              </h3>
              <p className="mt-2 text-sm text-zinc-400">
                คุมสิทธิ์การมองเห็นแปลงได้เองทุกแปลง ทั้งแบบเปิดเผย เฉพาะสมาชิกกลุ่ม หรือส่วนตัว พร้อมทำเนียบตรวจสอบพื้นที่
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-[#181a1d] p-4 text-xs">
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-300">
                เปิดเผย (สาธารณะ)
              </span>
              <span className="rounded-full bg-[#d4f43c]/15 px-3 py-1 font-semibold text-[#d4f43c]">
                เฉพาะกลุ่มสมาชิก
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-zinc-300">
                ส่วนตัว
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ============================================================
          SECTION 6: PROCESS (ขั้นตอนใช้งาน)
         ============================================================ */}
      <section
        id="process"
        className="border-t border-white/10 bg-[#0d0e10] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div {...inViewProps()} className="max-w-2xl">
            <span className="inline-flex items-center rounded-full border border-[#d4f43c]/40 bg-[#d4f43c]/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-[#d4f43c] uppercase">
              PROCESS • ขั้นตอนใช้งาน
            </span>
            <h2 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
              3 ขั้นตอนสู่การจัดการแปลงนาอย่างเป็นระบบ
            </h2>
          </motion.div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {PROCESS_STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  {...inViewProps(idx * 0.08)}
                  whileHover={prefersReducedMotion ? undefined : { y: -4 }}
                  className="rounded-3xl border border-white/10 bg-[#111214] p-7 transition hover:border-white/20"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold tracking-widest text-[#d4f43c]">
                      STEP {item.step}
                    </span>
                    <Icon className="h-5 w-5 text-zinc-400" />
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                    {item.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 7: STATS (ข้อมูลกลุ่ม — BY THE NUMBERS)
         ============================================================ */}
      <section id="stats" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <motion.div {...inViewProps()} className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-[#d4f43c]/40 bg-[#d4f43c]/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-[#d4f43c] uppercase">
            STATS • ข้อมูลกลุ่ม
          </span>
          <h2 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            ตัวเลขจริงจากการใช้งานในพื้นที่
          </h2>
        </motion.div>

        <div className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
          {STATS_ITEMS.map((stat, idx) => (
            <motion.div
              key={stat.label}
              {...inViewProps(idx * 0.05)}
              className="bg-[#111214] p-7"
            >
              <p className="text-4xl font-bold tracking-tight text-[#d4f43c]">
                {stat.value}
              </p>
              <p className="mt-3 text-sm font-semibold text-white">{stat.label}</p>
              <p className="mt-1 text-xs text-zinc-400">{stat.sub}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ============================================================
          SECTION 8: TESTIMONIALS + FINAL CTA + FOOTER
         ============================================================ */}
      <section className="border-t border-white/10 bg-[#0d0e10] py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div
            {...inViewProps()}
            className="rounded-3xl border border-white/10 bg-[#111214] p-8 sm:p-12"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#d4f43c] uppercase">
                <Users className="h-4 w-4" />
                เสียงตอบรับจากผู้ใช้งานจริงในชุมชน
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="เสียงตอบรับก่อนหน้า"
                  onClick={() =>
                    setVoiceIndex(
                      (prev) => (prev - 1 + COMMUNITY_VOICES.length) % COMMUNITY_VOICES.length
                    )
                  }
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-200 transition hover:bg-white/15"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="เสียงตอบรับถัดไป"
                  onClick={() =>
                    setVoiceIndex((prev) => (prev + 1) % COMMUNITY_VOICES.length)
                  }
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-200 transition hover:bg-white/15"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-8 min-h-[120px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={voiceIndex}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
                  transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                >
                  <p className="text-xl font-medium leading-relaxed text-white sm:text-2xl">
                    “{activeVoice.quote}”
                  </p>
                  <div className="mt-6">
                    <p className="text-sm font-bold text-white">{activeVoice.name}</p>
                    <p className="text-xs text-zinc-400">{activeVoice.role}</p>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>

          {/* Final CTA Banner */}
          <motion.div
            {...inViewProps(0.1)}
            className="relative mt-12 overflow-hidden rounded-3xl border border-[#d4f43c]/30 bg-gradient-to-br from-[#161a12] via-[#111214] to-[#0a0a0b] p-8 text-center sm:p-14"
          >
            <h2 className="mx-auto max-w-2xl text-2xl font-bold tracking-tight text-white sm:text-4xl">
              พร้อมเริ่มต้นจัดการแปลงนาของกลุ่มทุ่งล้อม ม.9 แล้วหรือยัง?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-400">
              เข้าสู่ระบบด้วยบัญชีสมาชิกหรือ Google เพื่อบันทึกแปลงนาและดูข้อมูลกลุ่มได้ทันที
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-[#d4f43c] px-6 py-3.5 text-sm font-bold text-zinc-950 transition hover:brightness-95"
              >
                เข้าสู่ระบบ / สมัครสมาชิก
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <footer className="border-t border-white/10 bg-[#0a0a0b] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-zinc-500 sm:px-6">
          <div className="flex items-center gap-2">
            <img
              src="/images/thunglom-logo-dark.jpg"
              alt="โลโก้กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9"
              className="h-6 w-6 rounded-full object-cover bg-[#0f1411]"
            />
            <span>ระบบสารสนเทศการรับแจ้งปัญหาการทำนาและบริการชุมชน</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-zinc-300">
              เข้าสู่ระบบ
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
