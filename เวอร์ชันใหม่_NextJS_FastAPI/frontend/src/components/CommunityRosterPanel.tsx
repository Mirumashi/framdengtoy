'use client';

import { Input, Textarea } from './ui/form-controls';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useThungLom } from '../context/ThungLomContext';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  Heart,
  Image as ImageIcon,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Sprout,
  Tag,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import { ActorSession } from '@/types/thunglom';

export interface CommunityRosterPanelProps {
  currentSession: ActorSession;
  onNotify: (msg: string) => void;
  initialTab?: CommunityTab;
  hideTabBar?: boolean;
  onRosterStatsChange?: (stats: {
    totalCount: number;
    boardCount: number;
    memberCount: number;
    farmerCount: number;
    adminCount: number;
  }) => void;
}

type CommunityTab = 'FEED' | 'ROSTER';

type FeedCategory = 'เมล็ดพันธุ์' | 'โรคพืช' | 'ราคาตลาด' | 'เครื่องจักร' | 'ทั่วไป';

type RosterRoleGroup = 'ADMIN' | 'BOARD' | 'MEMBER' | 'FARMER';

type RosterFilter = 'ALL' | RosterRoleGroup;

interface CommunityComment {
  id: string;
  authorId: string;
  author: string;
  roleLabel: string;
  content: string;
  dateLabel: string;
  likes: number;
  likedBy: string[];
}

interface CommunityPost {
  id: string;
  authorId: string;
  author: string;
  roleLabel: string;
  farmLocation: string;
  dateLabel: string;
  category: FeedCategory;
  content: string;
  imageUrl?: string;
  imageCaption?: string;
  likes: number;
  likedBy: string[];
  comments: CommunityComment[];
}

interface RosterMember {
  id: string;
  code: string;
  name: string;
  roleGroup: RosterRoleGroup;
  roleTitle: string;
  phone: string;
  rai: number;
  ngan: number;
  decimalRai: number;
  riceVariety: string;
  plotName: string;
  historySummary: string;
  issueStatus: 'ปลอดปัญหา' | 'แก้ไขแล้ว' | 'กำลังติดตาม' | 'ปกติ';
  issueDetail: string;
  verifiedForSale: boolean;
}

const FEED_CATEGORIES: FeedCategory[] = [
  'เมล็ดพันธุ์',
  'โรคพืช',
  'ราคาตลาด',
  'เครื่องจักร',
  'ทั่วไป',
];

const QUICK_POST_TEMPLATES: { label: string; category: FeedCategory; text: string }[] = [
  {
    label: 'สอบถามอัตราปุ๋ยรับท้อง',
    category: 'เมล็ดพันธุ์',
    text: 'ขอเรียนสอบถามสมาชิกทุกท่าน ขณะนี้แปลงข้าวพันธุ์ กข43 อายุ 65 วัน เริ่มเข้าสู่ระยะตั้งท้อง ควรพิจารณาใส่ปุ๋ยรับท้องสูตรใดและอัตราส่วนเท่าใดจึงจะเหมาะสมต่อคุณภาพเมล็ดพันธุ์',
  },
  {
    label: 'แจ้งเฝ้าระวังโรคใบจุดสีน้ำตาล',
    category: 'โรคพืช',
    text: 'ขอแจ้งเฝ้าระวังสำหรับสมาชิกพื้นที่คลองซอย 2 จากการสำรวจแปลงนาวันนี้พบอาการโรคใบจุดสีน้ำตาลประปราย ขอแนะนำให้สมาชิกตรวจสอบแปลงเพาะปลูกของตนเองอย่างใกล้ชิด',
  },
  {
    label: 'แจ้งตารางคิวรถไถและรถดูดข้าว',
    category: 'เครื่องจักร',
    text: 'แจ้งประชาสัมพันธ์ตารางคิวรถไถและรถดูดข้าวชุมชนบ้านทุ่งล้อม ม.9 สัปดาห์นี้ยังว่างช่วงวันพฤหัสบดีถึงวันศุกร์ สมาชิกท่านใดประสงค์จองคิวสามารถแจ้งผ่านกระดานนี้ได้',
  },
];

const RICE_VARIETY_LABEL: Record<string, string> = {
  RD43: 'กข43',
  KDML105: 'ขาวดอกมะลิ 105',
  RD6: 'ข้าวเหนียว กข6',
  RD79: 'กข79',
  RICEBERRY: 'ไรซ์เบอร์รี่อินทรีย์',
  '-': 'ส่วนบริหารและข้อมูลกลาง',
};

const INITIAL_COMMUNITY_POSTS: CommunityPost[] = [
  {
    id: 'post-01',
    authorId: 'usr-president',
    author: 'นายอานุก',
    roleLabel: 'ประธานกลุ่ม',
    farmLocation: 'แปลงต้นแบบทุ่งล้อมเหนือ (18.5 ไร่ • กข43)',
    dateLabel: '28 ต.ค. 2569',
    category: 'เมล็ดพันธุ์',
    content:
      'ขอเชิญชวนสมาชิกและเกษตรกรเครือข่ายทั้ง 20 ท่าน เดินสำรวจแปลงนาช่วงเช้าตรู่ในระยะข้าวออกรวง เพื่อตัดถอนต้นข้าวพันธุ์ปน (Roguing) ที่มีลักษณะความสูงหรือสีคอรวงแตกต่างจากพันธุ์หลัก พร้อมบันทึกกิจกรรมการทำนาในระบบให้ครบถ้วน เพื่อใช้เป็นข้อมูลอ้างอิงคุณภาพเมล็ดพันธุ์เมื่อจำหน่ายผลผลิตแก่โรงสีข้าวแต่ละแห่ง',
    likes: 24,
    likedBy: ['usr-vp', 'usr-mem1'],
    comments: [
      {
        id: 'cmt-01-01',
        authorId: 'usr-vp',
        author: 'นายวัชรา เดชอุปการ',
        roleLabel: 'รองประธานกลุ่ม',
        content:
          'รับทราบครับ แปลงคลองซอย 2 ดำเนินการตัดถอนพันธุ์ปนรอบแรกเสร็จเรียบร้อยแล้ว ต้นข้าวและรวงมีความสม่ำเสมอตามเกณฑ์มาตรฐาน',
        dateLabel: '28 ต.ค. 2569',
        likes: 5,
        likedBy: ['usr-president'],
      },
      {
        id: 'cmt-01-02',
        authorId: 'usr-far1',
        author: 'นายคำพัน บุญเรือง',
        roleLabel: 'เกษตรกรเครือข่าย (1/20)',
        content:
          'แปลงทุ่งล้อมใต้ 1 พันธุ์ กข43 เริ่มเข้าสู่ระยะรวงโน้มแล้ว ช่วงบ่ายวันนี้จะเข้าสำรวจตามแนวคันนาและบันทึกข้อมูลเข้าระบบเพิ่มเติมครับ',
        dateLabel: '28 ต.ค. 2569',
        likes: 3,
        likedBy: [],
      },
    ],
  },
  {
    id: 'post-02',
    authorId: 'usr-vp',
    author: 'นายวัชรา เดชอุปการ',
    roleLabel: 'รองประธานกลุ่ม',
    farmLocation: 'แปลงคลองซอย 2 (16.0 ไร่ • ขาวดอกมะลิ 105)',
    dateLabel: '27 ต.ค. 2569',
    category: 'โรคพืช',
    content:
      'ช่วงสัปดาห์นี้สภาพอากาศแดดจัดสลับฝนทิ้งช่วง หากแปลงใดพบอาการปลายใบม้วนจากเพลี้ยไฟ แนะนำให้สูบน้ำเข้าแปลงระดับประมาณ 5 เซนติเมตร ร่วมกับการฉีดพ่นน้ำหมักสารสกัดสะเดาในช่วงเย็นเวลา 16:30 น. จากการปฏิบัติจริงที่แปลงคลองซอย 2 ช่วยลดต้นทุนและควบคุมการระบาดได้อย่างมีประสิทธิภาพ',
    likes: 19,
    likedBy: ['usr-president'],
    comments: [
      {
        id: 'cmt-02-01',
        authorId: 'usr-mem1',
        author: 'นายสมศักดิ์ รักษ์ทุ่งล้อม',
        roleLabel: 'สมาชิกกลุ่มหลัก (1/5)',
        content:
          'ขอบคุณสำหรับแนวทางครับ แปลงโซน A1 เริ่มพบปลายใบม้วนเล็กน้อยบริเวณขอบแปลง เย็นนี้จะดำเนินการตามขั้นตอนดังกล่าวทันที',
        dateLabel: '27 ต.ค. 2569',
        likes: 2,
        likedBy: [],
      },
    ],
  },
  {
    id: 'post-03',
    authorId: 'usr-mem1',
    author: 'นายสมศักดิ์ รักษ์ทุ่งล้อม',
    roleLabel: 'สมาชิกกลุ่มหลัก (1/5)',
    farmLocation: 'แปลงเมล็ดพันธุ์ ม.9 โซน A1 (15.0 ไร่ • กข43)',
    dateLabel: '26 ต.ค. 2569',
    category: 'เครื่องจักร',
    content:
      'ขอแบ่งปันข้อมูลการใช้บริการรถดูดข้าวเปลือกชุมชน (อัตรา 600 บาท/ชั่วโมง) ที่ปักหมุดอยู่ในแผนที่บริการชุมชน การทำงานรวดเร็วและช่วยถนอมเมล็ดพันธุ์ไม่ให้แตกหัก สำหรับสมาชิกที่เตรียมแปลงรอบถัดไปสามารถตรวจสอบหมายเลขโทรศัพท์รถไถรับจ้างในพื้นที่ใกล้เคียง (450 บาท/ชั่วโมง) ได้จากแผนที่เช่นเดียวกัน',
    likes: 15,
    likedBy: [],
    comments: [],
  },
];

// ทำเนียบสมาชิกกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 ครบ 28 คน
// (ประธาน 1 + รองประธาน 1 + สมาชิกหลัก 5 + เกษตรกรเครือข่าย 20 + แอดมิน 1 = 28 คน)
const INITIAL_COMMUNITY_ROSTER: RosterMember[] = [
  {
    id: 'M-02',
    code: 'TL-PRE-01',
    name: 'นายอานุก',
    roleGroup: 'BOARD',
    roleTitle: 'ประธานกลุ่ม',
    phone: '081-234-5601',
    rai: 18,
    ngan: 2,
    decimalRai: 18.5,
    riceVariety: 'RD43',
    plotName: 'แปลงต้นแบบประธานอานุก (ทุ่งล้อมเหนือ)',
    historySummary:
      'เตรียมดิน 1 ต.ค. • หว่านเมล็ดพันธุ์หลัก กข43 • ใส่ปุ๋ยบำรุงครบ 2 ครั้ง • ตรวจตัดพันธุ์ปนเรียบร้อย',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'แปลงสะอาด ปลอดโรคและแมลงศัตรูข้าวร้อยละ 100',
    verifiedForSale: true,
  },
  {
    id: 'M-03',
    code: 'TL-VP-01',
    name: 'นายวัชรา เดชอุปการ',
    roleGroup: 'BOARD',
    roleTitle: 'รองประธานกลุ่ม',
    phone: '081-234-5602',
    rai: 16,
    ngan: 0,
    decimalRai: 16.0,
    riceVariety: 'KDML105',
    plotName: 'แปลงรองประธานวัชรา (คลองซอย 2)',
    historySummary:
      'ไถกลบตอซัง • ปักดำขาวดอกมะลิ 105 • ควบคุมระดับน้ำสม่ำเสมอ • บันทึกกิจกรรมครบถ้วน',
    issueStatus: 'แก้ไขแล้ว',
    issueDetail:
      'เคยพบโรคใบจุดสีน้ำตาลเล็กน้อยช่วงอายุ 35 วัน ฉีดพ่นชีวภัณฑ์ควบคุมจนหายเป็นปกติแล้ว',
    verifiedForSale: true,
  },
  // สมาชิกกลุ่มหลัก 5 คน
  {
    id: 'M-04',
    code: 'TL-MEM-01',
    name: 'นายสมศักดิ์ รักษ์ทุ่งล้อม',
    roleGroup: 'MEMBER',
    roleTitle: 'สมาชิกหลัก (คนที่ 1)',
    phone: '089-411-1001',
    rai: 15,
    ngan: 0,
    decimalRai: 15.0,
    riceVariety: 'RD43',
    plotName: 'แปลงเมล็ดพันธุ์ ม.9 โซน A1',
    historySummary:
      'ไถดะ-ไถแปร • หว่านเมล็ดพันธุ์ กข43 • ใส่ปุ๋ยระยะแตกกอและรับท้อง • ตัดถอนพันธุ์ปนเรียบร้อย',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ต้นข้าวแข็งแรง รวงสม่ำเสมอ ไม่พบโรคระบาด',
    verifiedForSale: true,
  },
  {
    id: 'M-05',
    code: 'TL-MEM-02',
    name: 'นางสาวพรทิพย์ ข้าวดี',
    roleGroup: 'MEMBER',
    roleTitle: 'สมาชิกหลัก (คนที่ 2)',
    phone: '089-411-1002',
    rai: 12,
    ngan: 2,
    decimalRai: 12.5,
    riceVariety: 'KDML105',
    plotName: 'แปลงเมล็ดพันธุ์ ม.9 โซน A2',
    historySummary:
      'เตรียมดินตามมาตรฐาน • ปักดำขาวดอกมะลิ 105 • ตรวจสอบความบริสุทธิ์เมล็ดพันธุ์ระยะออกรวง',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบโรคและแมลงศัตรูข้าวรบกวน',
    verifiedForSale: true,
  },
  {
    id: 'M-06',
    code: 'TL-MEM-03',
    name: 'นายบุญมี ศรีสุวรรณ',
    roleGroup: 'MEMBER',
    roleTitle: 'สมาชิกหลัก (คนที่ 3)',
    phone: '089-411-1003',
    rai: 14,
    ngan: 0,
    decimalRai: 14.0,
    riceVariety: 'RD6',
    plotName: 'แปลงเมล็ดพันธุ์ ม.9 โซน A3',
    historySummary:
      'ไถเตรียมดิน • เพาะปลูกข้าวเหนียว กข6 • ทำความสะอาดคันนาและร่องระบายน้ำ',
    issueStatus: 'แก้ไขแล้ว',
    issueDetail:
      'พบหอยเชอรี่กัดกินต้นกล้าช่วงเริ่มต้น ดำเนินการเก็บทำลายและใช้กากชาควบคุมเรียบร้อยแล้ว',
    verifiedForSale: true,
  },
  {
    id: 'M-07',
    code: 'TL-MEM-04',
    name: 'นางบัวผัน ปันสุข',
    roleGroup: 'MEMBER',
    roleTitle: 'สมาชิกหลัก (คนที่ 4)',
    phone: '089-411-1004',
    rai: 10,
    ngan: 0,
    decimalRai: 10.0,
    riceVariety: 'RD79',
    plotName: 'แปลงเมล็ดพันธุ์ ม.9 โซน A4',
    historySummary:
      'เตรียมแปลงนา • หว่านข้าว กข79 • บันทึกการใส่ปุ๋ยและดูแลระดับน้ำครบทุกระยะ',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ต้นข้าวเจริญเติบโตดี ผลผลิตต่อไร่อยู่ในเกณฑ์สูง',
    verifiedForSale: true,
  },
  {
    id: 'M-08',
    code: 'TL-MEM-05',
    name: 'นายทวีศักดิ์ ทองคำ',
    roleGroup: 'MEMBER',
    roleTitle: 'สมาชิกหลัก (คนที่ 5)',
    phone: '089-411-1005',
    rai: 11,
    ngan: 2,
    decimalRai: 11.5,
    riceVariety: 'RICEBERRY',
    plotName: 'แปลงเกษตรอินทรีย์ ม.9 โซน A5',
    historySummary:
      'ใช้ปุ๋ยหมักชีวภาพร้อยละ 100 • เพาะปลูกข้าวไรซ์เบอร์รี่ปลอดสาร • ผ่านการตรวจรับรองแปลงแล้ว',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ปลอดสารเคมีและไม่พบโรคหรือแมลงศัตรูพืช',
    verifiedForSale: true,
  },
  // เกษตรกรเครือข่าย 20 คน
  {
    id: 'F-01',
    code: 'TL-FAR-01',
    name: 'นายคำพัน บุญเรือง',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 1)',
    phone: '086-511-2001',
    rai: 9,
    ngan: 0,
    decimalRai: 9.0,
    riceVariety: 'RD43',
    plotName: 'แปลงทุ่งล้อมใต้ 1',
    historySummary: 'บันทึกไถเตรียมดิน หว่านข้าว กข43 และใส่ปุ๋ยครั้งที่ 1 และ 2 ครบถ้วน',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบปัญหาโรคข้าว',
    verifiedForSale: true,
  },
  {
    id: 'F-02',
    code: 'TL-FAR-02',
    name: 'นางสมจิตร มิตรดี',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 2)',
    phone: '086-511-2002',
    rai: 7,
    ngan: 2,
    decimalRai: 7.5,
    riceVariety: 'KDML105',
    plotName: 'แปลงทุ่งล้อมใต้ 2',
    historySummary: 'ปักดำข้าวขาวดอกมะลิ 105 กำจัดวัชพืชและใส่ปุ๋ยตามกำหนดระยะเวลา',
    issueStatus: 'แก้ไขแล้ว',
    issueDetail: 'เคยขาดน้ำช่วงฝนทิ้งช่วง 5 วัน สูบน้ำจากคลองซอยเข้าแปลงแก้ไขเรียบร้อยแล้ว',
    verifiedForSale: true,
  },
  {
    id: 'F-03',
    code: 'TL-FAR-03',
    name: 'นายประเสริฐ เกษตรเจริญ',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 3)',
    phone: '086-511-2003',
    rai: 12,
    ngan: 0,
    decimalRai: 12.0,
    riceVariety: 'RD6',
    plotName: 'แปลงหนองบัว ม.9',
    historySummary: 'เพาะปลูกข้าวเหนียว กข6 ดูแลระดับน้ำและตัดถอนพันธุ์ปนแล้ว',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'แปลงเพาะปลูกมีความสมบูรณ์ดี',
    verifiedForSale: true,
  },
  {
    id: 'F-04',
    code: 'TL-FAR-04',
    name: 'นายวิชัย ใจสู้',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 4)',
    phone: '086-511-2004',
    rai: 8,
    ngan: 0,
    decimalRai: 8.0,
    riceVariety: 'RD43',
    plotName: 'แปลงร่องเหมือง 1',
    historySummary: 'หว่านน้ำตม กข43 บันทึกการใส่ปุ๋ยและตรวจโรคแมลงทุกสัปดาห์',
    issueStatus: 'กำลังติดตาม',
    issueDetail: 'พบเพลี้ยไฟเล็กน้อยบริเวณขอบแปลง อยู่ระหว่างฉีดพ่นสารสกัดสะเดาควบคุม',
    verifiedForSale: true,
  },
  {
    id: 'F-05',
    code: 'TL-FAR-05',
    name: 'นางมาลี ศรีบ้านทุ่ง',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 5)',
    phone: '086-511-2005',
    rai: 6,
    ngan: 2,
    decimalRai: 6.5,
    riceVariety: 'KDML105',
    plotName: 'แปลงร่องเหมือง 2',
    historySummary: 'ปักดำข้าวขาวดอกมะลิ 105 ใส่ปุ๋ยอินทรีย์ร่วมกับปุ๋ยเคมีตามเกณฑ์',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
    verifiedForSale: true,
  },
  {
    id: 'F-06',
    code: 'TL-FAR-06',
    name: 'นายสุรพล คนขยัน',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 6)',
    phone: '086-511-2006',
    rai: 11,
    ngan: 0,
    decimalRai: 11.0,
    riceVariety: 'RD79',
    plotName: 'แปลงดอนแก้ว ม.9',
    historySummary: 'เพาะปลูกข้าว กข79 บันทึกวันหว่าน วันใส่ปุ๋ย และวันระบายน้ำก่อนเก็บเกี่ยว',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'รวงข้าวสมบูรณ์พร้อมเก็บเกี่ยวตามกำหนด',
    verifiedForSale: true,
  },
  {
    id: 'F-07',
    code: 'TL-FAR-07',
    name: 'นายสมหมาย สายชล',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 7)',
    phone: '086-511-2007',
    rai: 10,
    ngan: 2,
    decimalRai: 10.5,
    riceVariety: 'RD6',
    plotName: 'แปลงคลองหลวง 1',
    historySummary: 'เพาะปลูกข้าวเหนียว กข6 ตรวจคัดพันธุ์ปนครบ 2 รอบ',
    issueStatus: 'แก้ไขแล้ว',
    issueDetail: 'พบหญ้าข้าวนกขึ้นแซม ดำเนินการถอนกำจัดออกหมดแล้ว',
    verifiedForSale: true,
  },
  {
    id: 'F-08',
    code: 'TL-FAR-08',
    name: 'นางรำไพ ใฝ่ดี',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 8)',
    phone: '086-511-2008',
    rai: 5,
    ngan: 0,
    decimalRai: 5.0,
    riceVariety: 'RICEBERRY',
    plotName: 'แปลงอินทรีย์ริมคลอง',
    historySummary: 'เพาะปลูกข้าวไรซ์เบอร์รี่อินทรีย์ บันทึกการดูแลครบทุกสัปดาห์',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ปลอดโรคและแมลงศัตรูข้าวร้อยละ 100',
    verifiedForSale: true,
  },
  {
    id: 'F-09',
    code: 'TL-FAR-09',
    name: 'นายอุดม สมบูรณ์',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 9)',
    phone: '086-511-2009',
    rai: 13,
    ngan: 0,
    decimalRai: 13.0,
    riceVariety: 'RD43',
    plotName: 'แปลงทุ่งกว้าง ม.9',
    historySummary: 'ไถเตรียมดินด้วยรถไถกลุ่ม หว่าน กข43 และบำรุงปุ๋ยครบถ้วน',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
    verifiedForSale: true,
  },
  {
    id: 'F-10',
    code: 'TL-FAR-10',
    name: 'นายนิคม ร่มเย็น',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 10)',
    phone: '086-511-2010',
    rai: 8,
    ngan: 2,
    decimalRai: 8.5,
    riceVariety: 'KDML105',
    plotName: 'แปลงนาต้นขาม',
    historySummary: 'เพาะปลูกข้าวขาวดอกมะลิ 105 บันทึกประวัติการทำนาในระบบอย่างสม่ำเสมอ',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
    verifiedForSale: true,
  },
  {
    id: 'F-11',
    code: 'TL-FAR-11',
    name: 'นางจันทรา พาสุข',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 11)',
    phone: '086-511-2011',
    rai: 6,
    ngan: 0,
    decimalRai: 6.0,
    riceVariety: 'RD6',
    plotName: 'แปลงนาฝั่งตะวันออก 1',
    historySummary: 'ปักดำข้าวเหนียว กข6 ดูแลระดับน้ำและปุ๋ยครบถ้วน',
    issueStatus: 'แก้ไขแล้ว',
    issueDetail: 'มีน้ำท่วมขังหลังพายุฝน เปิดทางระบายน้ำออกทันเวลา ต้นข้าวปลอดภัย',
    verifiedForSale: true,
  },
  {
    id: 'F-12',
    code: 'TL-FAR-12',
    name: 'นายกิตติ มีโชค',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 12)',
    phone: '086-511-2012',
    rai: 9,
    ngan: 2,
    decimalRai: 9.5,
    riceVariety: 'RD79',
    plotName: 'แปลงนาฝั่งตะวันออก 2',
    historySummary: 'เพาะปลูกข้าว กข79 ตรวจสอบคุณภาพเมล็ดพันธุ์ร่วมกับรองประธานวัชรา',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
    verifiedForSale: true,
  },
  {
    id: 'F-13',
    code: 'TL-FAR-13',
    name: 'นายธงชัย ไทยเจริญ',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 13)',
    phone: '086-511-2013',
    rai: 7,
    ngan: 0,
    decimalRai: 7.0,
    riceVariety: 'RD43',
    plotName: 'แปลงนาหนองเต่า 1',
    historySummary: 'หว่านข้าว กข43 บันทึกตารางกิจกรรมการทำนาครบทุกระยะ',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
    verifiedForSale: true,
  },
  {
    id: 'F-14',
    code: 'TL-FAR-14',
    name: 'นางสายหยุด สุดใจ',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 14)',
    phone: '086-511-2014',
    rai: 5,
    ngan: 2,
    decimalRai: 5.5,
    riceVariety: 'KDML105',
    plotName: 'แปลงนาหนองเต่า 2',
    historySummary: 'เพาะปลูกข้าวขาวดอกมะลิ 105 ตัดถอนข้าวดีดและพันธุ์ปนแล้ว',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
    verifiedForSale: true,
  },
  {
    id: 'F-15',
    code: 'TL-FAR-15',
    name: 'นายมนัส พัฒนา',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 15)',
    phone: '086-511-2015',
    rai: 10,
    ngan: 0,
    decimalRai: 10.0,
    riceVariety: 'RD6',
    plotName: 'แปลงนาท่าข้าม 1',
    historySummary: 'เพาะปลูกข้าวเหนียว กข6 บันทึกการใส่ปุ๋ยและควบคุมระดับน้ำ',
    issueStatus: 'กำลังติดตาม',
    issueDetail: 'เฝ้าระวังโรคไหม้คอรวงช่วงอากาศชื้น พ่นเชื้อราไตรโคเดอร์มาป้องกันแล้ว',
    verifiedForSale: true,
  },
  {
    id: 'F-16',
    code: 'TL-FAR-16',
    name: 'นายสมพร ดอนมูล',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 16)',
    phone: '086-511-2016',
    rai: 8,
    ngan: 0,
    decimalRai: 8.0,
    riceVariety: 'RD43',
    plotName: 'แปลงนาท่าข้าม 2',
    historySummary: 'เพาะปลูกข้าว กข43 บันทึกกิจกรรมการทำนาครบทุกขั้นตอน',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
    verifiedForSale: true,
  },
  {
    id: 'F-17',
    code: 'TL-FAR-17',
    name: 'นางวรรณา นาดี',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 17)',
    phone: '086-511-2017',
    rai: 6,
    ngan: 2,
    decimalRai: 6.5,
    riceVariety: 'KDML105',
    plotName: 'แปลงนาท้ายหมู่บ้าน 1',
    historySummary: 'ปักดำข้าวขาวดอกมะลิ 105 ดูแลความสะอาดแปลงนาอย่างสม่ำเสมอ',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
    verifiedForSale: true,
  },
  {
    id: 'F-18',
    code: 'TL-FAR-18',
    name: 'นายอนุชา พาเจริญ',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 18)',
    phone: '086-511-2018',
    rai: 9,
    ngan: 0,
    decimalRai: 9.0,
    riceVariety: 'RD79',
    plotName: 'แปลงนาท้ายหมู่บ้าน 2',
    historySummary: 'เพาะปลูกข้าว กข79 บันทึกประวัติครบถ้วนเตรียมจำหน่ายแก่โรงสีข้าวแต่ละแห่ง',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
    verifiedForSale: true,
  },
  {
    id: 'F-19',
    code: 'TL-FAR-19',
    name: 'นายเฉลิม เสริมสุข',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 19)',
    phone: '086-511-2019',
    rai: 7,
    ngan: 2,
    decimalRai: 7.5,
    riceVariety: 'RD6',
    plotName: 'แปลงนาสันป่าสัก 1',
    historySummary: 'เพาะปลูกข้าวเหนียว กข6 ใส่ปุ๋ยและกำจัดวัชพืชตามบันทึกกิจกรรม',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
    verifiedForSale: true,
  },
  {
    id: 'F-20',
    code: 'TL-FAR-20',
    name: 'นางกัลยา ผาสุก',
    roleGroup: 'FARMER',
    roleTitle: 'เกษตรกรเครือข่าย (คนที่ 20)',
    phone: '086-511-2020',
    rai: 6,
    ngan: 0,
    decimalRai: 6.0,
    riceVariety: 'RICEBERRY',
    plotName: 'แปลงนาสันป่าสัก 2',
    historySummary: 'เพาะปลูกข้าวไรซ์เบอร์รี่อินทรีย์ ผ่านการตรวจรับรองแปลงโดยประธานอานุก',
    issueStatus: 'ปลอดปัญหา',
    issueDetail: 'ปลอดโรคและแมลงศัตรูข้าว',
    verifiedForSale: true,
  },
  // แอดมิน 1 คน
  {
    id: 'M-01',
    code: 'TL-ADM-01',
    name: 'ผู้ดูแลระบบ (แอดมินกลุ่ม)',
    roleGroup: 'ADMIN',
    roleTitle: 'แอดมินระบบ',
    phone: '081-100-9900',
    rai: 0,
    ngan: 0,
    decimalRai: 0,
    riceVariety: '-',
    plotName: 'ศูนย์ข้อมูลกลางบ้านทุ่งล้อม ม.9',
    historySummary:
      'ดูแลระบบสารสนเทศ ปรับปรุงแนวโน้มราคาข้าว สภาพอากาศ และตรวจสอบพิกัดโรงสีข้าวและรถไถรับจ้าง',
    issueStatus: 'ปกติ',
    issueDetail: 'ระบบทำงานปกติ ไม่มีข้อขัดข้อง',
    verifiedForSale: true,
  },
];

function getInitials(fullName: string): string {
  const cleaned = fullName
    .replace(/^(นาย|นางสาว|นาง|น\.ส\.|ผู้ดูแลระบบ)\s*/, '')
    .trim();
  return cleaned.slice(0, 2) || 'ทล';
}

function formatThaiToday(): string {
  const now = new Date();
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
  const day = now.getDate();
  const month = thaiMonths[now.getMonth()];
  const buddhistYear = now.getFullYear() + 543;
  return `${day} ${month} ${buddhistYear}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function CommunityRosterPanel({
  currentSession,
  onNotify,
  initialTab = 'FEED',
  hideTabBar = false,
  onRosterStatsChange,
}: CommunityRosterPanelProps) {
  const canManageRoster = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(
    currentSession.role
  );
  const [activeTab, setActiveTab] = useState<CommunityTab>(initialTab);

  // --- Community Feed State ---
  const [posts, setPosts] = useState<CommunityPost[]>(INITIAL_COMMUNITY_POSTS);
  const [newPostCategory, setNewPostCategory] = useState<FeedCategory>('เมล็ดพันธุ์');
  const [newPostContent, setNewPostContent] = useState<string>('');
  const [attachedImageUrl, setAttachedImageUrl] = useState<string>('');
  const [attachedImageName, setAttachedImageName] = useState<string>('');
  const [feedCategoryFilter, setFeedCategoryFilter] = useState<'ALL' | FeedCategory>('ALL');
  const [feedSearchQuery, setFeedSearchQuery] = useState<string>('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [zoomedImage, setZoomedImage] = useState<{ url: string; caption?: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // --- Roster Dynamic Members State (ซิงค์บัญชีสมัครใหม่ + แปลงนาจากแผนที่ + สมาชิกที่เพิ่มเอง) ---
  const router = useRouter();
  const {
    plots,
    riceVarieties,
    selectedPlot,
    handleSelectPlot,
    activityLogs,
    issueReports,
    handleSubmitIssueReport,
  } = useThungLom();
  const [reportingPost, setReportingPost] = useState<CommunityPost | null>(null);
  const [postReportReason, setPostReportReason] = useState<string>('เนื้อหาไม่เหมาะสม / ข้อมูลคลาดเคลื่อน');
  const [postReportDetail, setPostReportDetail] = useState<string>('');
  const dynamicVarietyLabel = useMemo(() => {
    const map: Record<string, string> = { ...RICE_VARIETY_LABEL };
    riceVarieties.forEach((v) => {
      map[v.code] = v.nameTh;
    });
    return map;
  }, [riceVarieties]);
  const [customRosterMembers, setCustomRosterMembers] = useState<RosterMember[]>([]);
  const [registeredAccounts, setRegisteredAccounts] = useState<
    { userId: string; memberId: string; name: string; phone?: string; role: string; roleLabel: string }[]
  >([]);
  const [showAddMemberForm, setShowAddMemberForm] = useState<boolean>(false);
  const [newMemberName, setNewMemberName] = useState<string>('');
  const [newMemberPhone, setNewMemberPhone] = useState<string>('');
  const [newMemberRoleGroup, setNewMemberRoleGroup] = useState<RosterRoleGroup>('FARMER');
  const [newMemberPlotName, setNewMemberPlotName] = useState<string>('');
  const [newMemberRai, setNewMemberRai] = useState<number>(5);
  const [newMemberNgan, setNewMemberNgan] = useState<number>(0);
  const [newMemberVariety, setNewMemberVariety] = useState<string>('KDML105');

  const [rosterFilter, setRosterFilter] = useState<RosterFilter>('ALL');
  const [varietyFilter, setVarietyFilter] = useState<string>('ALL');
  const [issueStatusFilter, setIssueStatusFilter] = useState<'ALL' | 'HAS_ISSUE' | 'NORMAL'>('ALL');
  const [rosterSearchQuery, setRosterSearchQuery] = useState<string>('');
  const [selectedMemberModal, setSelectedMemberModal] = useState<RosterMember | null>(null);

  useEffect(() => {
    try {
      const savedCustom = window.localStorage.getItem('thunglom_nextjs_custom_roster_v1');
      if (savedCustom) {
        const parsed = JSON.parse(savedCustom);
        if (Array.isArray(parsed)) setCustomRosterMembers(parsed);
      }
      const savedUsers = window.localStorage.getItem('thunglom_nextjs_registered_users_v1');
      if (savedUsers) {
        const parsedUsers = JSON.parse(savedUsers);
        if (Array.isArray(parsedUsers)) setRegisteredAccounts(parsedUsers);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const allRosterMembers = useMemo(() => {
    const baseList: RosterMember[] = [...customRosterMembers, ...INITIAL_COMMUNITY_ROSTER];
    const existingNames = new Set(baseList.map((m) => m.name.trim()));
    const existingIds = new Set(baseList.map((m) => m.id));

    // ดึงบัญชีที่สมัครใหม่จากหน้า /login เข้ามาแสดงในทำเนียบอัตโนมัติ (ข้ามบัญชีผู้เยี่ยมชม)
    const fromRegistered: RosterMember[] = [];
    registeredAccounts.forEach((acc) => {
      if (acc.role === 'GUEST' || acc.memberId === 'GUEST-PUBLIC') return;
      const cleanName = acc.name.split(' (')[0].trim();
      if (!cleanName || existingNames.has(cleanName) || existingIds.has(acc.memberId)) return;
      const roleGroup: RosterRoleGroup =
        acc.role === 'ADMIN'
          ? 'ADMIN'
          : acc.role === 'PRESIDENT' || acc.role === 'VICE_PRESIDENT'
          ? 'BOARD'
          : acc.role === 'MEMBER'
          ? 'MEMBER'
          : 'FARMER';
      const ownedPlots = plots.filter(
        (p) => p.memberId === acc.memberId || p.userId === acc.userId || p.ownerName === cleanName
      );
      const totalWah = ownedPlots.reduce((sum, p) => sum + p.rai * 400 + p.ngan * 100 + p.wah, 0);
      const rai = Math.floor(totalWah / 400);
      const ngan = Math.floor((totalWah % 400) / 100);
      const decimalRai = Number((totalWah / 400).toFixed(2));
      fromRegistered.push({
        id: acc.memberId || `M-REG-${acc.userId}`,
        code: `TL-NEW-${acc.memberId}`,
        name: cleanName,
        roleGroup,
        roleTitle: acc.roleLabel || 'เกษตรกรเครือข่าย',
        phone: acc.phone || '08X-XXX-XXXX',
        plotName: ownedPlots[0]?.name || 'แปลงนาสมาชิกใหม่ ม.9',
        rai,
        ngan,
        decimalRai,
        riceVariety: ownedPlots[0]?.riceVariety || 'KDML105',
        issueStatus: 'ปกติ',
        issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
        verifiedForSale: true,
        historySummary: 'ลงทะเบียนสมาชิกใหม่เข้าสู่ระบบกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
      });
      existingNames.add(cleanName);
      if (acc.memberId) existingIds.add(acc.memberId);
    });

    const addDynamicMember = (params: {
      memberId: string;
      userId?: string;
      name: string;
      role: string;
      roleLabel: string;
      phone?: string;
      summary: string;
    }) => {
      const cleanName = params.name.split(' (')[0].trim();
      if (
        !cleanName ||
        params.role === 'GUEST' ||
        params.memberId === 'GUEST-PUBLIC' ||
        cleanName.includes('ผู้เยี่ยมชม') ||
        existingNames.has(cleanName) ||
        (params.memberId && existingIds.has(params.memberId))
      ) {
        return;
      }
      const roleGroup: RosterRoleGroup =
        params.role === 'ADMIN'
          ? 'ADMIN'
          : params.role === 'PRESIDENT' || params.role === 'VICE_PRESIDENT'
          ? 'BOARD'
          : params.role === 'MEMBER'
          ? 'MEMBER'
          : 'FARMER';
      const ownedPlots = plots.filter(
        (p) =>
          (params.memberId && p.memberId === params.memberId) ||
          (params.userId && p.userId === params.userId) ||
          p.ownerName.trim() === cleanName
      );
      const totalWah = ownedPlots.reduce((sum, p) => sum + p.rai * 400 + p.ngan * 100 + p.wah, 0);
      fromRegistered.push({
        id: params.memberId || `M-LIVE-${cleanName}`,
        code: `TL-${params.memberId || 'LIVE'}`,
        name: cleanName,
        roleGroup,
        roleTitle: params.roleLabel || 'เกษตรกรเครือข่าย',
        phone: params.phone || '08X-XXX-XXXX',
        plotName: ownedPlots[0]?.name || 'แปลงนาสมาชิก ม.9',
        rai: Math.floor(totalWah / 400),
        ngan: Math.floor((totalWah % 400) / 100),
        decimalRai: Number((totalWah / 400).toFixed(2)),
        riceVariety: ownedPlots[0]?.riceVariety || 'KDML105',
        issueStatus: 'ปกติ',
        issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
        verifiedForSale: true,
        historySummary: params.summary,
      });
      existingNames.add(cleanName);
      if (params.memberId) existingIds.add(params.memberId);
    };

    if (currentSession && currentSession.name) {
      addDynamicMember({
        memberId: currentSession.memberId,
        userId: currentSession.userId,
        name: currentSession.name,
        role: currentSession.role,
        roleLabel: currentSession.roleLabel,
        phone: currentSession.phone,
        summary: 'ผู้ใช้งานปัจจุบันในระบบกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
      });
    }

    plots.forEach((p) => {
      addDynamicMember({
        memberId: p.memberId,
        userId: p.userId,
        name: p.ownerName,
        role: p.ownerRole?.includes('แอดมิน')
          ? 'ADMIN'
          : p.ownerRole?.includes('ประธาน')
          ? 'PRESIDENT'
          : p.ownerRole?.includes('สมาชิก')
          ? 'MEMBER'
          : 'FARMER',
        roleLabel: p.ownerRole || 'เกษตรกรเครือข่าย',
        summary: 'เจ้าของแปลงนาในระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
      });
    });

    // ซิงค์พื้นที่แปลงนา บันทึกกิจกรรมล่าสุด และรายงานปัญหาจริงให้สมาชิกแต่ละคน
    const merged = [...fromRegistered, ...baseList].map((member) => {
      const matchedPlots = plots.filter(
        (p) => !p.archived && (p.memberId === member.id || p.ownerName.trim() === member.name.trim())
      );
      const matchedPlotIds = new Set(matchedPlots.map((p) => p.id));
      const latestLog = activityLogs.find(
        (l) => matchedPlotIds.has(l.plotId) || l.by?.trim() === member.name.trim()
      );
      const memberIssues = issueReports.filter(
        (r) => matchedPlotIds.has(r.plotId) || r.ownerName?.trim() === member.name.trim()
      );
      const openIssue = memberIssues.find((r) => r.status !== 'แก้ไขแล้ว');
      const resolvedIssue = memberIssues.find((r) => r.status === 'แก้ไขแล้ว');

      const totalWah = matchedPlots.reduce((sum, p) => sum + p.rai * 400 + p.ngan * 100 + p.wah, 0);
      const nextRai = totalWah > 0 ? Math.floor(totalWah / 400) : member.rai;
      const nextNgan = totalWah > 0 ? Math.floor((totalWah % 400) / 100) : member.ngan;
      const nextDecimalRai = totalWah > 0 ? Number((totalWah / 400).toFixed(2)) : member.decimalRai;

      return {
        ...member,
        rai: nextRai,
        ngan: nextNgan,
        decimalRai: nextDecimalRai,
        riceVariety: matchedPlots[0]?.riceVariety || member.riceVariety,
        plotName:
          matchedPlots.length > 1
            ? `${matchedPlots[0].name} (+${matchedPlots.length - 1} แปลง)`
            : matchedPlots[0]?.name || member.plotName,
        historySummary: latestLog
          ? `${latestLog.stage} • ${latestLog.title}`
          : member.historySummary,
        issueStatus: openIssue
          ? 'กำลังติดตาม'
          : resolvedIssue
            ? 'แก้ไขแล้ว'
            : member.issueStatus,
        issueDetail: openIssue
          ? `${openIssue.issueType} (${openIssue.status})`
          : resolvedIssue
            ? `แก้ไขแล้ว: ${resolvedIssue.issueType}`
            : member.issueDetail,
      };
    });

    return merged;
  }, [customRosterMembers, registeredAccounts, plots, activityLogs, issueReports, currentSession]);

  const handleAddMemberToRoster = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    const roleTitleMap: Record<RosterRoleGroup, string> = {
      BOARD: 'กรรมการบริหารกลุ่ม',
      MEMBER: 'สมาชิกองค์กร (org_member)',
      FARMER: 'เกษตรกรเครือข่าย (farmer)',
      ADMIN: 'แอดมินดูแลระบบ (admin)',
    };
    const decimalRai = Number((newMemberRai + newMemberNgan / 4).toFixed(2));
    const created: RosterMember = {
      id: `M-NEW-${Date.now().toString().slice(-4)}`,
      code: `TL-M9-${Date.now().toString().slice(-3)}`,
      name: newMemberName.trim(),
      roleGroup: newMemberRoleGroup,
      roleTitle: roleTitleMap[newMemberRoleGroup],
      phone: newMemberPhone.trim() || '08X-XXX-XXXX',
      plotName: newMemberPlotName.trim() || `แปลงนาของ ${newMemberName.trim()}`,
      rai: newMemberRai,
      ngan: newMemberNgan,
      decimalRai,
      riceVariety: newMemberVariety,
      issueStatus: 'ปกติ',
      issueDetail: 'ไม่พบปัญหาในแปลงเพาะปลูก',
      verifiedForSale: true,
      historySummary: 'เพิ่มรายชื่อสมาชิกเข้าสู่ทำเนียบกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
    };
    const next = [created, ...customRosterMembers];
    setCustomRosterMembers(next);
    try {
      window.localStorage.setItem('thunglom_nextjs_custom_roster_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    setNewMemberName('');
    setNewMemberPhone('');
    setNewMemberPlotName('');
    setShowAddMemberForm(false);
    onNotify(`เพิ่ม "${created.name}" เข้าสู่ทำเนียบสมาชิกเรียบร้อยแล้ว`);
  };

  // --- Computed Values ---
  const filteredPosts = useMemo(() => {
    const q = feedSearchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (feedCategoryFilter !== 'ALL' && post.category !== feedCategoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = `${post.author} ${post.roleLabel} ${post.category} ${post.farmLocation} ${post.content}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [posts, feedCategoryFilter, feedSearchQuery]);

  const rosterStats = useMemo(() => {
    const totalRai = allRosterMembers.reduce((sum, m) => sum + m.decimalRai, 0);
    const boardCount = allRosterMembers.filter((m) => m.roleGroup === 'BOARD').length;
    const memberCount = allRosterMembers.filter((m) => m.roleGroup === 'MEMBER').length;
    const farmerCount = allRosterMembers.filter((m) => m.roleGroup === 'FARMER').length;
    const adminCount = allRosterMembers.filter((m) => m.roleGroup === 'ADMIN').length;
    const varietyTotals: Record<string, number> = {};
    allRosterMembers.forEach((m) => {
      const code = m.riceVariety || 'OTHER';
      varietyTotals[code] = (varietyTotals[code] ?? 0) + m.decimalRai;
    });
    const topVarieties = Object.entries(varietyTotals)
      .filter(([, area]) => area > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return {
      totalCount: allRosterMembers.length,
      totalRai,
      boardCount,
      memberCount,
      farmerCount,
      adminCount,
      topVarieties,
    };
  }, [allRosterMembers]);

  useEffect(() => {
    if (!onRosterStatsChange) return;
    const boardCount = allRosterMembers.filter((m) => m.roleGroup === 'BOARD').length;
    onRosterStatsChange({
      totalCount: rosterStats.totalCount,
      boardCount,
      memberCount: rosterStats.memberCount,
      farmerCount: rosterStats.farmerCount,
      adminCount: rosterStats.adminCount,
    });
  }, [allRosterMembers, rosterStats, onRosterStatsChange]);

  const filteredRoster = useMemo(() => {
    const q = rosterSearchQuery.trim().toLowerCase();
    return allRosterMembers.filter((member) => {
      if (rosterFilter !== 'ALL' && member.roleGroup !== rosterFilter) {
        return false;
      }
      if (varietyFilter !== 'ALL' && member.riceVariety !== varietyFilter) {
        return false;
      }
      if (issueStatusFilter === 'HAS_ISSUE' && member.issueStatus !== 'กำลังติดตาม') {
        return false;
      }
      if (issueStatusFilter === 'NORMAL' && member.issueStatus === 'กำลังติดตาม') {
        return false;
      }
      if (!q) return true;
      const varietyName = RICE_VARIETY_LABEL[member.riceVariety] ?? member.riceVariety;
      const haystack = `${member.code} ${member.name} ${member.roleTitle} ${member.plotName} ${member.riceVariety} ${varietyName} ${member.phone} ${member.issueStatus} ${member.historySummary}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [allRosterMembers, rosterFilter, varietyFilter, issueStatusFilter, rosterSearchQuery]);

  // --- Feed Handlers ---
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG หรือ WebP) เท่านั้น');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (result) {
        setAttachedImageUrl(result);
        setAttachedImageName(file.name);
        onNotify(`แนบรูปภาพ "${file.name}" พร้อมเผยแพร่แล้ว`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAttachedImage = () => {
    setAttachedImageUrl('');
    setAttachedImageName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPostContent.trim();
    if (!trimmed) {
      onNotify('กรุณาระบุข้อความหรือคำถามที่ต้องการแลกเปลี่ยนก่อนเผยแพร่');
      return;
    }

    const cleanAuthorName = currentSession.name.split(' (')[0];
    const newPost: CommunityPost = {
      id: `post-${Date.now()}`,
      authorId: currentSession.userId,
      author: cleanAuthorName,
      roleLabel: currentSession.roleLabel,
      farmLocation: 'กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
      dateLabel: formatThaiToday(),
      category: newPostCategory,
      content: trimmed,
      imageUrl: attachedImageUrl || undefined,
      imageCaption: attachedImageName || undefined,
      likes: 0,
      likedBy: [],
      comments: [],
    };

    setPosts((prev) => [newPost, ...prev]);
    setNewPostContent('');
    handleRemoveAttachedImage();
    setFeedCategoryFilter('ALL');
    onNotify(`เผยแพร่โพสต์หมวดหมู่ "${newPostCategory}" สู่กระดานแลกเปลี่ยนองค์ความรู้เรียบร้อยแล้ว`);
  };

  const handleToggleLikePost = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const alreadyLiked = post.likedBy.includes(currentSession.userId);
        const nextLikedBy = alreadyLiked
          ? post.likedBy.filter((id) => id !== currentSession.userId)
          : [...post.likedBy, currentSession.userId];
        return {
          ...post,
          likedBy: nextLikedBy,
          likes: alreadyLiked ? Math.max(0, post.likes - 1) : post.likes + 1,
        };
      })
    );
  };

  const handleToggleLikeComment = (postId: string, commentId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          comments: post.comments.map((cmt) => {
            if (cmt.id !== commentId) return cmt;
            const alreadyLiked = cmt.likedBy.includes(currentSession.userId);
            const nextLikedBy = alreadyLiked
              ? cmt.likedBy.filter((id) => id !== currentSession.userId)
              : [...cmt.likedBy, currentSession.userId];
            return {
              ...cmt,
              likedBy: nextLikedBy,
              likes: alreadyLiked ? Math.max(0, cmt.likes - 1) : cmt.likes + 1,
            };
          }),
        };
      })
    );
  };

  const handleAddComment = (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const draft = (commentDrafts[postId] ?? '').trim();
    if (!draft) {
      onNotify('กรุณากรอกข้อความแสดงความคิดเห็นก่อนส่ง');
      return;
    }

    const cleanAuthorName = currentSession.name.split(' (')[0];
    const newComment: CommunityComment = {
      id: `cmt-${Date.now()}`,
      authorId: currentSession.userId,
      author: cleanAuthorName,
      roleLabel: currentSession.roleLabel,
      content: draft,
      dateLabel: formatThaiToday(),
      likes: 0,
      likedBy: [],
    };

    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? { ...post, comments: [...post.comments, newComment] }
          : post
      )
    );
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    onNotify('บันทึกความคิดเห็นตอบกลับใต้โพสต์เรียบร้อยแล้ว');
  };

  // --- Roster Handlers ---
  const handleExportCsv = () => {
    const headers = [
      'ลำดับ',
      'รหัสสมาชิก',
      'ชื่อ-นามสกุล',
      'ตำแหน่งในกลุ่ม',
      'โทรศัพท์',
      'ชื่อแปลงเพาะปลูก',
      'เนื้อที่ (ไร่)',
      'เนื้อที่ (งาน)',
      'เนื้อที่รวม (ไร่ทศนิยม)',
      'พันธุ์ข้าวที่เพาะปลูก',
      'ประวัติกิจกรรมการทำนา',
      'สถานะปัญหาในแปลงนา',
      'รายละเอียดประวัติปัญหา',
    ];

    const rows = filteredRoster.map((member, index) => [
      index + 1,
      member.code,
      member.name,
      member.roleTitle,
      member.phone,
      member.plotName,
      member.rai,
      member.ngan,
      member.decimalRai.toFixed(2),
      RICE_VARIETY_LABEL[member.riceVariety] ?? member.riceVariety,
      member.historySummary,
      member.issueStatus,
      member.issueDetail,
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `thunglom_roster_${filteredRoster.length}_members.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onNotify(
      `ส่งออกข้อมูลทำเนียบสมาชิกจำนวน ${filteredRoster.length} รายการ เป็นไฟล์ Excel CSV (UTF-8 BOM) เรียบร้อยแล้ว`
    );
  };

  const getIssueBadgeClasses = (status: RosterMember['issueStatus']): string => {
    switch (status) {
      case 'ปลอดปัญหา':
        return 'border-[#c8dfd0] bg-[#edf5ef] text-[#164a1a]';
      case 'แก้ไขแล้ว':
        return 'border-[#bfdbfe] bg-[#eff6ff] text-[#1e40af]';
      case 'กำลังติดตาม':
        return 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]';
      default:
        return 'border-[#d4d6ce] bg-[#f6f5f0] text-[#3d473f]';
    }
  };

  const getRoleBadgeClasses = (roleGroup: RosterRoleGroup): string => {
    switch (roleGroup) {
      case 'BOARD':
        return 'border-[#1b5e20]/30 bg-[#edf5ef] text-[#144718]';
      case 'MEMBER':
        return 'border-[#b45309]/30 bg-[#fef3c7]/60 text-[#92400e]';
      case 'ADMIN':
        return 'border-[#334155]/30 bg-[#f1f5f9] text-[#1e293b]';
      default:
        return 'border-[#d4d6ce] bg-[#fafaf7] text-[#3d473f]';
    }
  };

  return (
    <section className="space-y-6">
      {/* แถบสลับ 2 แท็บย่อยแบบ Editorial Agri-Tech */}
      <div className="rounded-lg border border-[#d4d6ce] bg-white shadow-sm">
        {!hideTabBar && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e8e1] px-4 pt-3 sm:px-6">
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('FEED')}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition ${
                  activeTab === 'FEED'
                    ? 'border-[#1b5e20] bg-[#f4f8f5] text-[#144718]'
                    : 'border-transparent text-[#5a655c] hover:border-[#cfd3c9] hover:text-[#1c241e]'
                }`}
              >
                <MessageSquare className="h-4 w-4" />
                <span>กระดานแลกเปลี่ยนองค์ความรู้ชุมชน</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('ROSTER')}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition ${
                  activeTab === 'ROSTER'
                    ? 'border-[#1b5e20] bg-[#f4f8f5] text-[#144718]'
                    : 'border-transparent text-[#5a655c] hover:border-[#cfd3c9] hover:text-[#1c241e]'
                }`}
              >
                <Users className="h-4 w-4" />
                <span>ตรวจสอบจำนวนพื้นที่เพาะปลูกและประวัติรายบุคคล</span>
              </button>
            </div>

            <div className="pb-2 text-xs text-[#5a655c] sm:pb-0">
              ผู้ใช้งานปัจจุบัน:{' '}
              <strong className="text-[#1c241e]">{currentSession.name}</strong>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* แท็บที่ 1: กระดานแลกเปลี่ยนองค์ความรู้ชุมชน (Community Feed)     */}
        {/* ================================================================ */}
        {activeTab === 'FEED' && (
          <div className="space-y-6 p-4 sm:p-6">
            {/* ฟอร์มสร้างโพสต์ใหม่ */}
            <form
              onSubmit={handleCreatePost}
              className="space-y-4 rounded-lg border border-[#d4d6ce] bg-[#fafaf7] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#1b5e20]/30 bg-[#1b5e20] text-xs font-bold text-white">
                    {getInitials(currentSession.name)}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#1c241e]">
                        {currentSession.name}
                      </span>
                      <span className="rounded border border-[#c8dfd0] bg-[#edf5ef] px-2 py-0.5 text-[11px] font-semibold text-[#164a1a]">
                        {currentSession.roleLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#5a655c]">
                      แบ่งปันองค์ความรู้ ข้อซักถาม หรือแจ้งข่าวสารการเพาะปลูกภายในกลุ่มบ้านทุ่งล้อม ม.9
                    </p>
                  </div>
                </div>
              </div>

              {/* เลือกหมวดหมู่ */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-[#4a554c]">
                  <Tag className="h-3.5 w-3.5 text-[#1b5e20]" />
                  <span>หมวดหมู่หัวข้อ:</span>
                </span>
                {FEED_CATEGORIES.map((category) => {
                  const isActive = newPostCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setNewPostCategory(category)}
                      className={`rounded-md border px-3 py-1 text-xs font-semibold transition ${
                        isActive
                          ? 'border-[#1b5e20] bg-[#1b5e20] text-white'
                          : 'border-[#cfd3c9] bg-white text-[#3d473f] hover:border-[#1b5e20]/60 hover:bg-[#f1f7f2]'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>

              {/* แม่แบบหัวข้อสนทนาด่วน */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-[#5a655c]">แม่แบบหัวข้อสนทนา:</span>
                {QUICK_POST_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setNewPostCategory(tpl.category);
                      setNewPostContent(tpl.text);
                    }}
                    className="rounded border border-[#d4d6ce] bg-white px-2.5 py-1 font-medium text-[#3d473f] transition hover:border-[#1b5e20] hover:bg-[#edf5ef] hover:text-[#144718]"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              {/* ช่องพิมพ์เนื้อหาโพสต์ */}
              <Textarea
                rows={3}
                value={newPostContent}
                onChange={(e) => setNewPostContent(e.target.value)}
                placeholder="ระบุข้อมูลการเพาะปลูก ข้อซักถาม หรือแลกเปลี่ยนเทคนิคการดูแลแปลงนาร่วมกับสมาชิกกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9..."
                className="w-full rounded-md border border-[#c5c9be] bg-white p-3.5 text-sm leading-relaxed text-[#1c241e] placeholder:text-[#7a847b] focus:border-[#1b5e20] focus:outline-none"
              />

              {/* ตัวอย่างภาพที่แนบจากเครื่อง */}
              {attachedImageUrl && (
                <div className="relative overflow-hidden rounded-md border border-[#cfd3c9] bg-white">
                  <img
                    src={attachedImageUrl}
                    alt={attachedImageName || 'ภาพประกอบโพสต์'}
                    className="max-h-64 w-full object-cover"
                  />
                  <div className="flex items-center justify-between border-t border-[#e6e8e1] bg-[#fafaf7] px-3 py-1.5 text-xs text-[#4a554c]">
                    <span className="truncate font-medium">{attachedImageName}</span>
                    <button
                      type="button"
                      onClick={handleRemoveAttachedImage}
                      className="inline-flex items-center gap-1 rounded border border-[#fca5a5] bg-[#fef2f2] px-2 py-0.5 text-[11px] font-semibold text-[#991b1b] hover:bg-[#fee2e2]"
                    >
                      <X className="h-3 w-3" />
                      <span>นำรูปภาพออก</span>
                    </button>
                  </div>
                </div>
              )}

              {/* แถบปุ่มแนบรูปภาพและปุ่มเผยแพร่ */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e6e8e1] pt-3">
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#c5c9be] bg-white px-3 py-1.5 text-xs font-semibold text-[#2d3830] transition hover:border-[#1b5e20] hover:bg-[#f1f7f2]"
                  >
                    <ImageIcon className="h-4 w-4 text-[#1b5e20]" />
                    <span>แนบรูปภาพจากเครื่อง</span>
                  </button>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#1b5e20] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#144718]"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>เผยแพร่โพสต์สู่ชุมชน</span>
                </button>
              </div>
            </form>

            {/* แถบกรองหมวดหมู่และค้นหาโพสต์ */}
            <div className="flex flex-col gap-3 rounded-lg border border-[#e6e8e1] bg-[#fafaf7] p-3.5 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFeedCategoryFilter('ALL')}
                  className={`rounded-md border px-3 py-1 text-xs font-semibold transition ${
                    feedCategoryFilter === 'ALL'
                      ? 'border-[#1b5e20] bg-[#1b5e20] text-white'
                      : 'border-[#d4d6ce] bg-white text-[#3d473f] hover:bg-[#f1f5f2]'
                  }`}
                >
                  ทั้งหมด
                </button>
                {FEED_CATEGORIES.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setFeedCategoryFilter(category)}
                    className={`rounded-md border px-3 py-1 text-xs font-semibold transition ${
                      feedCategoryFilter === category
                        ? 'border-[#1b5e20] bg-[#1b5e20] text-white'
                        : 'border-[#d4d6ce] bg-white text-[#3d473f] hover:bg-[#f1f5f2]'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative w-full md:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-[#7a847b]" />
                  <Input density="compact"
                    type="text"
                    value={feedSearchQuery}
                    onChange={(e) => setFeedSearchQuery(e.target.value)}
                    placeholder="ค้นหาเนื้อหา ผู้เขียน หรือหมวดหมู่..."
                    className="w-full rounded-md border border-[#c5c9be] bg-white py-1.5 pl-8 pr-3 text-xs text-[#1c241e] focus:border-[#1b5e20] focus:outline-none"
                  />
                </div>
                <span className="whitespace-nowrap text-xs font-semibold text-[#5a655c]">
                  แสดง {filteredPosts.length} โพสต์
                </span>
              </div>
            </div>

            {/* รายการโพสต์ในกระดานชุมชน */}
            {filteredPosts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#cfd3c9] bg-[#fafaf7] p-10 text-center">
                <Sprout className="mx-auto h-8 w-8 text-[#1b5e20]/60" />
                <h3 className="mt-2 text-sm font-bold text-[#1c241e]">
                  ไม่พบโพสต์ที่ตรงกับเงื่อนไขการค้นหา
                </h3>
                <p className="mt-1 text-xs text-[#5a655c]">
                  ท่านสามารถปรับเปลี่ยนตัวกรองหมวดหมู่หรือเริ่มเผยแพร่หัวข้อสนทนาใหม่ได้จากแบบฟอร์มด้านบน
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredPosts.map((post) => {
                  const isLiked = post.likedBy.includes(currentSession.userId);
                  return (
                    <article
                      key={post.id}
                      className="space-y-4 rounded-lg border border-[#d4d6ce] bg-white p-5 shadow-xs"
                    >
                      {/* ส่วนหัวโพสต์ */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#c8dfd0] bg-[#edf5ef] text-xs font-bold text-[#144718]">
                            {getInitials(post.author)}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#1c241e]">
                                {post.author}
                              </span>
                              <span className="rounded border border-[#c8dfd0] bg-[#edf5ef] px-2 py-0.5 text-[11px] font-semibold text-[#164a1a]">
                                {post.roleLabel}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#5a655c]">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3 text-[#1b5e20]" />
                                {post.farmLocation}
                              </span>
                              <span>•</span>
                              <span>{post.dateLabel}</span>
                            </div>
                          </div>
                        </div>

                        <span className="shrink-0 rounded border border-[#d4d6ce] bg-[#f6f5f0] px-2.5 py-0.5 text-[11px] font-semibold text-[#3d473f]">
                          {post.category}
                        </span>
                      </div>

                      {/* เนื้อหาโพสต์ */}
                      <p className="whitespace-pre-line text-sm leading-relaxed text-[#252f27]">
                        {post.content}
                      </p>

                      {/* ภาพแนบ (ถ้ามี) */}
                      {post.imageUrl && (
                        <div className="overflow-hidden rounded-md border border-[#d4d6ce] bg-[#f6f5f0]">
                          <button
                            type="button"
                            onClick={() =>
                              setZoomedImage({
                                url: post.imageUrl!,
                                caption: post.imageCaption,
                              })
                            }
                            className="group relative block w-full text-left"
                          >
                            <img
                              src={post.imageUrl}
                              alt={post.imageCaption || 'ภาพประกอบโพสต์'}
                              className="max-h-80 w-full object-cover transition group-hover:opacity-95"
                            />
                            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded bg-[#1c241e]/80 px-2 py-1 text-[11px] font-medium text-white">
                              <ZoomIn className="h-3.5 w-3.5" />
                              <span>ขยายภาพ</span>
                            </span>
                          </button>
                          {post.imageCaption && (
                            <div className="border-t border-[#e6e8e1] bg-[#fafaf7] px-3 py-1.5 text-xs text-[#5a655c]">
                              {post.imageCaption}
                            </div>
                          )}
                        </div>
                      )}

                      {/* ปุ่มถูกใจ & จำนวนความคิดเห็น */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[#e6e8e1] py-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleLikePost(post.id)}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
                              isLiked
                                ? 'border-[#b91c1c]/30 bg-[#fef2f2] text-[#991b1b]'
                                : 'border-[#d4d6ce] bg-[#fafaf7] text-[#3d473f] hover:border-[#b91c1c]/40 hover:bg-[#fef2f2]/60'
                            }`}
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${
                                isLiked ? 'fill-[#b91c1c] text-[#b91c1c]' : 'text-[#5a655c]'
                              }`}
                            />
                            <span>
                              {isLiked ? 'ถูกใจแล้ว' : 'ถูกใจ'} • {post.likes}
                            </span>
                          </button>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5a655c]">
                            <MessageSquare className="h-3.5 w-3.5 text-[#1b5e20]" />
                            <span>{post.comments.length} ความคิดเห็น</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setReportingPost(post);
                              setPostReportDetail('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            <span>รายงานกระทู้</span>
                          </button>
                        </div>
                      </div>

                      {/* ส่วนความคิดเห็นโต้ตอบใต้โพสต์ */}
                      <div className="space-y-3">
                        {post.comments.length > 0 && (
                          <div className="space-y-2.5">
                            {post.comments.map((cmt) => {
                              const cmtLiked = cmt.likedBy.includes(currentSession.userId);
                              return (
                                <div
                                  key={cmt.id}
                                  className="flex items-start gap-2.5 rounded-md border border-[#e6e8e1] bg-[#fafaf7] p-3"
                                >
                                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#cfd3c9] bg-white text-[11px] font-bold text-[#144718]">
                                    {getInitials(cmt.author)}
                                  </div>
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex flex-wrap items-center justify-between gap-1">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-xs font-bold text-[#1c241e]">
                                          {cmt.author}
                                        </span>
                                        <span className="rounded border border-[#d4d6ce] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#4a554c]">
                                          {cmt.roleLabel}
                                        </span>
                                      </div>
                                      <span className="text-[11px] text-[#7a847b]">
                                        {cmt.dateLabel}
                                      </span>
                                    </div>
                                    <p className="text-xs leading-relaxed text-[#2d3830]">
                                      {cmt.content}
                                    </p>
                                    <div>
                                      <button
                                        type="button"
                                        onClick={() => handleToggleLikeComment(post.id, cmt.id)}
                                        className={`inline-flex items-center gap-1 text-[11px] font-semibold transition ${
                                          cmtLiked
                                            ? 'text-[#991b1b]'
                                            : 'text-[#5a655c] hover:text-[#1b5e20]'
                                        }`}
                                      >
                                        <Heart
                                          className={`h-3 w-3 ${
                                            cmtLiked ? 'fill-[#b91c1c] text-[#b91c1c]' : ''
                                          }`}
                                        />
                                        <span>
                                          {cmtLiked ? 'ถูกใจแล้ว' : 'ถูกใจ'} • {cmt.likes}
                                        </span>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* ฟอร์มส่งความคิดเห็นใหม่ */}
                        <form
                          onSubmit={(e) => handleAddComment(e, post.id)}
                          className="flex items-center gap-2"
                        >
                          <Input
                            type="text"
                            value={commentDrafts[post.id] ?? ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({
                                ...prev,
                                [post.id]: e.target.value,
                              }))
                            }
                            placeholder="เขียนความคิดเห็นหรือคำแนะนำเพิ่มเติม..."
                            className="flex-1 rounded-md border border-[#c5c9be] bg-[#fafaf7] px-3 py-2 text-xs text-[#1c241e] focus:border-[#1b5e20] focus:bg-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#1b5e20] bg-[#edf5ef] px-3 py-2 text-xs font-bold text-[#144718] transition hover:bg-[#1b5e20] hover:text-white"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>ตอบกลับ</span>
                          </button>
                        </form>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* แท็บที่ 2: ทำเนียบตรวจสอบจำนวนพื้นที่เพาะปลูกและประวัติ 28 คน    */}
        {/* ================================================================ */}
        {activeTab === 'ROSTER' && (
          <div className="space-y-6 p-4 sm:p-6">
            {/* ส่วนสรุปโครงสร้างบุคลากรและยอดรวมไร่ทั้งหมดของกลุ่ม */}
            <div className="rounded-lg border border-[#144718] bg-[#163a24] p-5 text-white">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#f4d35e]">
                    โครงสร้างบุคลากรและฐานข้อมูลพื้นที่เพาะปลูกรายแปลง
                  </span>
                  <h2 className="mt-1 text-lg font-bold text-white sm:text-xl">
                    ทำเนียบตรวจสอบจำนวนพื้นที่เพาะปลูกและประวัติของสมาชิกรายบุคคล (รวม{' '}
                    {rosterStats.totalCount} คน)
                  </h2>
                  <p className="mt-1 text-xs text-[#d6e5da]">
                    ตรวจสอบจำนวนพื้นที่เพาะปลูก พันธุ์ข้าว ประวัติกิจกรรมการทำนา
                    และประวัติปัญหาที่เกิดขึ้นในแต่ละแปลงนาของสมาชิกกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex shrink-0 items-center gap-2 self-start rounded-md bg-[#f4d35e] px-4 py-2.5 text-xs font-bold text-[#1c241e] transition hover:bg-[#f7de7e] md:self-auto"
                >
                  <Download className="h-4 w-4" />
                  <span>ส่งออกตารางเป็น Excel CSV (UTF-8)</span>
                </button>
              </div>

              {/* การ์ดสรุป 5 กลุ่มบุคลากรและยอดรวมไร่ */}
              <div className="mt-5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 lg:grid-cols-5">
                <div className="rounded-md border border-[#2d5a3e] bg-[#1e4b30] p-3.5">
                  <span className="block text-[11px] text-[#b9d4c1]">ประธานกลุ่ม</span>
                  <strong className="mt-0.5 block text-sm font-bold text-[#f4d35e]">
                    นายอานุก
                  </strong>
                  <span className="text-[11px] text-[#d6e5da]">พื้นที่ 18 ไร่ 2 งาน (กข43)</span>
                </div>

                <div className="rounded-md border border-[#2d5a3e] bg-[#1e4b30] p-3.5">
                  <span className="block text-[11px] text-[#b9d4c1]">รองประธานกลุ่ม</span>
                  <strong className="mt-0.5 block text-sm font-bold text-[#f4d35e]">
                    นายวัชรา เดชอุปการ
                  </strong>
                  <span className="text-[11px] text-[#d6e5da]">พื้นที่ 16 ไร่ 0 งาน (มะลิ 105)</span>
                </div>

                <div className="rounded-md border border-[#2d5a3e] bg-[#1e4b30] p-3.5">
                  <span className="block text-[11px] text-[#b9d4c1]">สมาชิกหลัก</span>
                  <strong className="mt-0.5 block text-base font-bold text-white">
                    {rosterStats.memberCount} คน
                  </strong>
                  <span className="text-[11px] text-[#d6e5da]">แปลงผลิตเมล็ดพันธุ์หลัก</span>
                </div>

                <div className="rounded-md border border-[#2d5a3e] bg-[#1e4b30] p-3.5">
                  <span className="block text-[11px] text-[#b9d4c1]">เกษตรกรเครือข่าย</span>
                  <strong className="mt-0.5 block text-base font-bold text-white">
                    {rosterStats.farmerCount} คน
                  </strong>
                  <span className="text-[11px] text-[#d6e5da]">สมาชิกผู้เพาะปลูกบ้านทุ่งล้อม ม.9</span>
                </div>

                <div className="col-span-2 rounded-md border border-[#f4d35e]/40 bg-[#1e4b30] p-3.5 sm:col-span-1">
                  <span className="block text-[11px] text-[#b9d4c1]">
                    พื้นที่เพาะปลูกรวมทั้งหมด
                  </span>
                  <strong className="mt-0.5 block text-base font-bold text-[#f4d35e]">
                    {rosterStats.totalRai.toFixed(1)} ไร่
                  </strong>
                  <span className="text-[11px] text-[#d6e5da]">
                    รวมแอดมินดูแลระบบ {rosterStats.adminCount} คน
                  </span>
                </div>
              </div>
              {rosterStats.topVarieties.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#2d5a3e] pt-3 text-[11px]">
                  <span className="font-semibold text-[#b9d4c1]">สัดส่วนพันธุ์ข้าวในกลุ่ม:</span>
                  {rosterStats.topVarieties.map(([code, raiSum]) => (
                    <span
                      key={code}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#3a6b4c] bg-[#1b432b] px-2.5 py-0.5 font-semibold text-white"
                    >
                      <Sprout className="h-3 w-3 text-[#f4d35e]" />
                      <span>{dynamicVarietyLabel[code] ?? code}</span>
                      <span className="text-[#f4d35e]">{raiSum.toFixed(1)} ไร่</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* ตัวกรองตำแหน่ง + ปุ่มเพิ่มสมาชิกใหม่เข้าทำเนียบ + ช่องค้นหา */}
            <div className="space-y-3 rounded-lg border border-[#e6e8e1] bg-[#fafaf7] p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'ALL', label: 'ทั้งหมด' },
                      { key: 'BOARD', label: 'ประธานและรองประธาน' },
                      { key: 'MEMBER', label: 'สมาชิกหลัก' },
                      { key: 'FARMER', label: 'เกษตรกรเครือข่าย' },
                      { key: 'ADMIN', label: 'แอดมิน' },
                    ] as { key: RosterFilter; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setRosterFilter(item.key)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
                        rosterFilter === item.key
                          ? 'border-[#1b5e20] bg-[#1b5e20] text-white'
                          : 'border-[#d4d6ce] bg-white text-[#3d473f] hover:bg-[#f1f5f2]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="กรองตามพันธุ์ข้าว"
                    value={varietyFilter}
                    onChange={(e) => setVarietyFilter(e.target.value)}
                    className="rounded-md border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1c241e] focus:border-[#1b5e20] focus:outline-none"
                  >
                    <option value="ALL">ทุกพันธุ์ข้าว</option>
                    {riceVarieties.map((v) => (
                      <option key={v.code} value={v.code}>
                        {v.nameTh}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="กรองตามสถานะแปลง"
                    value={issueStatusFilter}
                    onChange={(e) =>
                      setIssueStatusFilter(e.target.value as 'ALL' | 'HAS_ISSUE' | 'NORMAL')
                    }
                    className="rounded-md border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1c241e] focus:border-[#1b5e20] focus:outline-none"
                  >
                    <option value="ALL">ทุกสถานะแปลง</option>
                    <option value="HAS_ISSUE">กำลังติดตามปัญหา</option>
                    <option value="NORMAL">ปกติ / แก้ไขแล้ว</option>
                  </select>
                  {canManageRoster && (
                    <button
                      type="button"
                      onClick={() => setShowAddMemberForm((prev) => !prev)}
                      className="rounded-md bg-[#1b5e20] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#144718]"
                    >
                      + เพิ่มรายชื่อสมาชิกใหม่
                    </button>
                  )}
                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-[#7a847b]" />
                    <Input density="compact"
                      type="text"
                      value={rosterSearchQuery}
                      onChange={(e) => setRosterSearchQuery(e.target.value)}
                      placeholder="ค้นหาชื่อ รหัส ชื่อแปลง หรือพันธุ์ข้าว..."
                      className="w-full rounded-md border border-[#c5c9be] bg-white py-1.5 pl-8 pr-3 text-xs text-[#1c241e] focus:border-[#1b5e20] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {canManageRoster && showAddMemberForm && (
                <form
                  onSubmit={handleAddMemberToRoster}
                  className="grid grid-cols-1 gap-2.5 rounded-lg border border-[#c8dfd0] bg-white p-3.5 text-xs sm:grid-cols-12"
                >
                  <Input
                    type="text"
                    required
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    placeholder="ชื่อ-นามสกุล เช่น นายสมปอง รักนา"
                    className="rounded-md border border-[#cfd3c9] px-3 py-2 sm:col-span-3"
                  />
                  <Input
                    type="text"
                    value={newMemberPhone}
                    onChange={(e) => setNewMemberPhone(e.target.value)}
                    placeholder="เบอร์โทร 08X-XXX-XXXX"
                    className="rounded-md border border-[#cfd3c9] px-3 py-2 sm:col-span-2"
                  />
                  <select
                    value={newMemberRoleGroup}
                    onChange={(e) => setNewMemberRoleGroup(e.target.value as RosterRoleGroup)}
                    className="rounded-md border border-[#cfd3c9] bg-white px-2.5 py-2 font-semibold sm:col-span-2"
                  >
                    <option value="FARMER">เกษตรกรเครือข่าย</option>
                    <option value="MEMBER">สมาชิกองค์กร</option>
                    <option value="BOARD">ประธาน/รองประธาน</option>
                    <option value="ADMIN">แอดมิน</option>
                  </select>
                  <Input
                    type="text"
                    value={newMemberPlotName}
                    onChange={(e) => setNewMemberPlotName(e.target.value)}
                    placeholder="ชื่อแปลงนา"
                    className="rounded-md border border-[#cfd3c9] px-3 py-2 sm:col-span-2"
                  />
                  <div className="grid grid-cols-2 gap-1.5 sm:col-span-2">
                    <Input
                      type="number"
                      min={0}
                      value={newMemberRai}
                      onChange={(e) => setNewMemberRai(Number(e.target.value))}
                      placeholder="ไร่"
                      className="rounded-md border border-[#cfd3c9] px-2 py-2 font-bold"
                    />
                    <Input
                      type="number"
                      min={0}
                      max={3}
                      value={newMemberNgan}
                      onChange={(e) => setNewMemberNgan(Number(e.target.value))}
                      placeholder="งาน"
                      className="rounded-md border border-[#cfd3c9] px-2 py-2 font-bold"
                    />
                  </div>
                  <div className="flex items-center sm:col-span-1">
                    <button
                      type="submit"
                      className="w-full rounded-md bg-[#1b5e20] py-2 font-bold text-white hover:bg-[#144718]"
                    >
                      บันทึก
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* มุมมองการ์ดบนมือถือ (< md) */}
            <div className="space-y-2.5 md:hidden">
              {filteredRoster.length === 0 ? (
                <div className="rounded-lg border border-[#d4d6ce] bg-white p-6 text-center text-xs text-[#5a655c]">
                  ไม่พบข้อมูลสมาชิกที่ตรงกับคำค้นหา
                </div>
              ) : (
                filteredRoster.map((member) => (
                  <div
                    key={`m-roster-${member.id}`}
                    className="rounded-lg border border-[#d4d6ce] bg-white p-3.5 text-xs space-y-2 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-[#1c241e] truncate">{member.name}</div>
                        <div className="text-[11px] text-[#5a655c]">{member.code} • {member.plotName}</div>
                      </div>
                      <span className={`shrink-0 inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${getRoleBadgeClasses(member.roleGroup)}`}>
                        {member.roleTitle}
                      </span>
                    </div>
                    <div className="text-[#2d3830]">
                      พันธุ์: <strong>{dynamicVarietyLabel[member.riceVariety] ?? member.riceVariety}</strong> •{' '}
                      {member.decimalRai > 0 ? `${member.rai} ไร่ ${member.ngan} งาน` : 'ไม่มีแปลง'}
                    </div>
                    {member.phone && (
                      <a
                        href={`tel:${member.phone.replace(/[^0-9+]/g, '')}`}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 font-bold text-emerald-900"
                      >
                        <Phone className="h-4 w-4" />
                        <span>โทร. {member.phone}</span>
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* ตารางทำเนียบสมาชิก */}
            <div className="hidden md:block overflow-x-auto rounded-lg border border-[#d4d6ce]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#d4d6ce] bg-[#f4f3ee] text-[11px] font-bold uppercase text-[#3d473f]">
                    <th className="px-3.5 py-3">#</th>
                    <th className="px-3.5 py-3">ชื่อ-นามสกุล / ข้อมูลติดต่อ</th>
                    <th className="px-3.5 py-3">ตำแหน่งในกลุ่ม</th>
                    <th className="px-3.5 py-3">พื้นที่เพาะปลูกและชื่อแปลง</th>
                    <th className="px-3.5 py-3">พันธุ์ข้าว</th>
                    <th className="px-3.5 py-3">ประวัติกิจกรรมการทำนา</th>
                    <th className="px-3.5 py-3">ประวัติปัญหาในแปลงนา</th>
                    <th className="px-3.5 py-3 text-right">ตรวจสอบประวัติ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e6e8e1] bg-white">
                  {filteredRoster.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-[#5a655c]">
                        ไม่พบข้อมูลสมาชิกที่ตรงกับคำค้นหา
                      </td>
                    </tr>
                  ) : (
                    filteredRoster.map((member, index) => (
                      <tr
                        key={member.id}
                        className="transition hover:bg-[#f9faf7]"
                      >
                        <td className="whitespace-nowrap px-3.5 py-3 font-mono text-[11px] text-[#5a655c]">
                          {index + 1}
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-[#1c241e]">{member.name}</div>
                          <div className="mt-0.5 flex items-center gap-2 whitespace-nowrap text-[11px] text-[#5a655c]">
                            <span className="font-mono whitespace-nowrap">{member.code}</span>
                            <span>•</span>
                            {member.phone && member.phone !== '08X-XXX-XXXX' ? (
                              <a
                                href={`tel:${member.phone.replace(/[^0-9+]/g, '')}`}
                                className="inline-flex items-center gap-1 font-semibold text-[#1b5e20] hover:underline whitespace-nowrap"
                              >
                                <Phone className="h-3 w-3 shrink-0" />
                                <span>{member.phone}</span>
                              </a>
                            ) : (
                              <span className="text-[#7a847b]">ไม่ระบุเบอร์</span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3">
                          <span
                            className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${getRoleBadgeClasses(
                              member.roleGroup
                            )}`}
                          >
                            {member.roleTitle}
                          </span>
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-[#144718]">
                            {member.decimalRai > 0
                              ? `${member.rai} ไร่ ${member.ngan} งาน (${member.decimalRai.toFixed(1)} ไร่)`
                              : 'ไม่มีแปลงเพาะปลูก'}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#5a655c]">
                            <span>{member.plotName}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3 font-medium text-[#2d3830]">
                          {dynamicVarietyLabel[member.riceVariety] ?? member.riceVariety}
                        </td>
                        <td className="max-w-xs px-3.5 py-3 text-[11px] leading-relaxed text-[#4a554c]">
                          <p className="line-clamp-2">{member.historySummary}</p>
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${getIssueBadgeClasses(
                              member.issueStatus
                            )}`}
                          >
                            {member.issueStatus === 'กำลังติดตาม' ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            <span>{member.issueStatus}</span>
                          </span>
                          <p className="mt-1 max-w-[200px] line-clamp-1 text-[11px] text-[#5a655c]">
                            {member.issueDetail}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedMemberModal(member)}
                              className="inline-flex items-center gap-1 rounded border border-[#cfd3c9] bg-[#fafaf7] px-2.5 py-1.5 text-[11px] font-semibold text-[#2d3830] transition hover:border-[#1b5e20] hover:bg-[#edf5ef]"
                              title="ตรวจสอบรายละเอียดประวัติการเพาะปลูก"
                            >
                              <Eye className="h-3.5 w-3.5 text-[#1b5e20]" />
                              <span>ดูประวัติ</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal: ตรวจสอบรายละเอียดประวัติการเพาะปลูกรายบุคคล */}
      {selectedMemberModal && (() => {
        const memberPlots = plots.filter(
          (p) =>
            !p.archived &&
            (p.memberId === selectedMemberModal.id ||
              p.ownerName.trim() === selectedMemberModal.name.trim())
        );
        const memberPlotIds = new Set(memberPlots.map((p) => p.id));
        const memberLogs = activityLogs
          .filter(
            (l) =>
              memberPlotIds.has(l.plotId) ||
              l.by?.trim() === selectedMemberModal.name.trim()
          )
          .slice(0, 5);
        const memberIssues = issueReports
          .filter(
            (r) =>
              memberPlotIds.has(r.plotId) ||
              r.ownerName?.trim() === selectedMemberModal.name.trim()
          )
          .slice(0, 5);

        return (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c241e]/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="รายละเอียดประวัติการเพาะปลูกของสมาชิก"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#d4d6ce] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#e6e8e1] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1b5e20] text-sm font-bold text-white">
                  {getInitials(selectedMemberModal.name)}
                </div>
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#1b5e20]">
                    {selectedMemberModal.code} • {selectedMemberModal.roleTitle}
                  </span>
                  <h3 className="text-lg font-bold text-[#1c241e]">
                    {selectedMemberModal.name}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMemberModal(null)}
                className="rounded-md border border-[#d4d6ce] p-1.5 text-[#5a655c] hover:bg-[#f6f5f0] hover:text-[#1c241e]"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-[#e6e8e1] bg-[#fafaf7] p-3">
                  <span className="block text-[11px] font-semibold text-[#5a655c]">
                    พื้นที่เพาะปลูกรวมทั้งหมด
                  </span>
                  <strong className="mt-0.5 block text-sm text-[#144718]">
                    {selectedMemberModal.decimalRai > 0
                      ? `${selectedMemberModal.rai} ไร่ ${selectedMemberModal.ngan} งาน (${selectedMemberModal.decimalRai.toFixed(1)} ไร่)`
                      : 'ส่วนบริหารและข้อมูลกลาง'}
                  </strong>
                  <span className="text-[#4a554c]">
                    {memberPlots.length > 0
                      ? `ดูแลทั้งหมด ${memberPlots.length} แปลง`
                      : selectedMemberModal.plotName}
                  </span>
                </div>

                <div className="rounded-md border border-[#e6e8e1] bg-[#fafaf7] p-3">
                  <span className="block text-[11px] font-semibold text-[#5a655c]">
                    พันธุ์ข้าวหลักและข้อมูลติดต่อ
                  </span>
                  <strong className="mt-0.5 block text-sm text-[#1c241e]">
                    {dynamicVarietyLabel[selectedMemberModal.riceVariety] ??
                      selectedMemberModal.riceVariety}
                  </strong>
                  {selectedMemberModal.phone && selectedMemberModal.phone !== '08X-XXX-XXXX' ? (
                    <a
                      href={`tel:${selectedMemberModal.phone.replace(/[^0-9+]/g, '')}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#1b5e20] hover:underline"
                    >
                      <Phone className="h-3 w-3" />
                      {selectedMemberModal.phone}
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#7a847b]">
                      <Phone className="h-3 w-3" />
                      ไม่ระบุเบอร์ติดต่อ
                    </span>
                  )}
                </div>
              </div>

              {/* รายการแปลงนาทั้งหมดของสมาชิก (รองรับหลายแปลง) */}
              <div className="rounded-md border border-[#e6e8e1] bg-white p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#1c241e]">
                    รายการแปลงนาในความดูแล ({memberPlots.length > 0 ? memberPlots.length : 1} แปลง)
                  </span>
                </div>
                {memberPlots.length > 0 ? (
                  <div className="mt-2.5 max-h-48 space-y-2 overflow-y-auto pr-1">
                    {memberPlots.map((p, idx) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#e6e8e1] bg-[#fafaf7] p-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 font-bold text-[#1c241e]">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: p.color || '#1b5e20' }}
                            />
                            <span className="truncate">
                              {idx + 1}. {p.name}
                            </span>
                            {p.approvalStatus === 'PENDING' && (
                              <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                รออนุมัติ
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#4a554c]">
                            ขนาด: <strong className="text-[#144718]">{p.rai} ไร่ {p.ngan} งาน {p.wah} ตร.ว.</strong> • พันธุ์:{' '}
                            <strong>{dynamicVarietyLabel[p.riceVariety] ?? p.riceVariety}</strong>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectPlot(p);
                              setSelectedMemberModal(null);
                              router.push('/');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#1b5e20]/30 bg-[#edf5ef] px-2 py-1 text-[11px] font-bold text-[#1b5e20] hover:bg-[#d8ebdd]"
                          >
                            <MapPin className="h-3 w-3" />
                            <span>ดูแผนที่</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectPlot(p);
                              setSelectedMemberModal(null);
                              router.push('/checklists');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#d4d6ce] bg-white px-2 py-1 text-[11px] font-semibold text-[#2d3830] hover:bg-[#f1f5f2]"
                          >
                            <span>บันทึกทำนา</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1.5 text-[#4a554c]">{selectedMemberModal.plotName}</p>
                )}
              </div>

              <div className="rounded-md border border-[#e6e8e1] bg-white p-3.5">
                <div className="flex items-center gap-1.5 font-bold text-[#1c241e]">
                  <ShieldCheck className="h-4 w-4 text-[#1b5e20]" />
                  <span>ประวัติกิจกรรมการทำนาตามระยะการเพาะปลูก</span>
                </div>
                {memberLogs.length > 0 ? (
                  <ul className="mt-2 space-y-1.5">
                    {memberLogs.map((log) => {
                      const plotTitle = plots.find((p) => p.id === log.plotId)?.name;
                      return (
                        <li
                          key={log.id}
                          className="rounded border border-[#e6e8e1] bg-[#fafaf7] px-2.5 py-1.5 text-[11px] text-[#3d473f]"
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold text-[#1c241e]">
                            <span>{log.stage} • {log.title}</span>
                            <span className="shrink-0 text-[10px] text-[#5a655c]">{log.date}</span>
                          </div>
                          {plotTitle && (
                            <div className="text-[10.5px] text-[#5a655c]">แปลง: {plotTitle}</div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-1.5 leading-relaxed text-[#3d473f]">
                    {selectedMemberModal.historySummary}
                  </p>
                )}
              </div>

              <div className="rounded-md border border-[#e6e8e1] bg-white p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#1c241e]">
                    ประวัติปัญหาที่เกิดขึ้นในแปลงนา
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${getIssueBadgeClasses(
                      selectedMemberModal.issueStatus
                    )}`}
                  >
                    {selectedMemberModal.issueStatus}
                  </span>
                </div>
                {memberIssues.length > 0 ? (
                  <ul className="mt-2 space-y-1.5">
                    {memberIssues.map((iss) => (
                      <li
                        key={iss.id}
                        className="rounded border border-[#e6e8e1] bg-[#fafaf7] px-2.5 py-1.5 text-[11px] text-[#3d473f]"
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold text-[#1c241e]">
                          <span>{iss.issueType} — {iss.plotName}</span>
                          <span className="shrink-0 rounded bg-stone-200 px-1.5 py-0.5 text-[10px] text-stone-800">
                            {iss.status}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-[#5a655c]">วันที่แจ้ง: {iss.date}</div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 leading-relaxed text-[#3d473f]">
                    {selectedMemberModal.issueDetail}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#e6e8e1] pt-4">
              <button
                type="button"
                onClick={() => setSelectedMemberModal(null)}
                className="rounded-md border border-[#c5c9be] bg-white px-4 py-2 text-xs font-semibold text-[#3d473f] hover:bg-[#f6f5f0]"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Modal: ขยายภาพประกอบโพสต์ */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c241e]/80 p-4 backdrop-blur-xs"
          onClick={() => setZoomedImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="ภาพประกอบขนาดเต็ม"
        >
          <div
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-lg border border-[#d4d6ce] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              className="absolute right-3 top-3 rounded-full bg-[#1c241e]/80 p-1.5 text-white hover:bg-[#1c241e]"
              aria-label="ปิดภาพขยาย"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={zoomedImage.url}
              alt={zoomedImage.caption || 'ภาพประกอบขนาดเต็ม'}
              className="max-h-[80vh] w-full object-contain bg-[#1c241e]"
            />
            {zoomedImage.caption && (
              <div className="border-t border-[#e6e8e1] bg-white px-4 py-2.5 text-xs font-medium text-[#3d473f]">
                {zoomedImage.caption}
              </div>
            )}
          </div>
        </div>
      )}
      {/* Modal: รายงานกระทู้ชุมชน */}
      {reportingPost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c241e]/65 p-4 backdrop-blur-xs"
          onClick={() => setReportingPost(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#d4d6ce] bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e6e8e1] pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-700" />
                <h3 className="text-base font-bold text-[#1c241e]">รายงานกระทู้ชุมชน</h3>
              </div>
              <button
                type="button"
                onClick={() => setReportingPost(null)}
                className="rounded-md p-1 text-[#5a655c] hover:bg-[#f6f5f0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const detailText = [
                  `รายงานกระทู้ชุมชนโดย ${reportingPost.author} (${reportingPost.category})`,
                  `เนื้อหา: "${reportingPost.content.slice(0, 120)}"`,
                  `สาเหตุ: ${postReportReason}`,
                  postReportDetail.trim() ? `รายละเอียดเพิ่มเติม: ${postReportDetail.trim()}` : '',
                ]
                  .filter(Boolean)
                  .join(' • ');
                const ok = await handleSubmitIssueReport({
                  plotId: selectedPlot.id,
                  targetAudience: 'GROUP_ORG',
                  issueType: `รายงานกระทู้ชุมชน (${postReportReason})`,
                  severity: 'ปานกลาง (ต้องรีบดูแล)',
                  detail: detailText,
                  solution: 'รอแอดมินและสมาชิกกลุ่มตรวจสอบเนื้อหากระทู้',
                  escalationMode: 'MANUAL',
                });
                if (ok) {
                  setReportingPost(null);
                  setPostReportDetail('');
                  onNotify('ส่งรายงานกระทู้เข้าศูนย์ตรวจสอบและแดชบอร์ดแอดมินเรียบร้อยแล้ว');
                }
              }}
              className="space-y-3 text-xs"
            >
              <div className="rounded-lg border border-[#e6e8e1] bg-[#fafaf7] p-3 space-y-1">
                <div className="font-bold text-[#1c241e]">
                  ผู้โพสต์: {reportingPost.author} ({reportingPost.category})
                </div>
                <p className="text-[#4a554c] line-clamp-2">{reportingPost.content}</p>
              </div>
              <div>
                <label className="block font-bold text-[#1c241e] mb-1">สาเหตุที่รายงาน:</label>
                <select
                  value={postReportReason}
                  onChange={(e) => setPostReportReason(e.target.value)}
                  className="w-full rounded-lg border border-[#c5c9be] bg-white px-3 py-2 font-semibold"
                >
                  <option value="เนื้อหาไม่เหมาะสม / ข้อมูลคลาดเคลื่อน">
                    เนื้อหาไม่เหมาะสม / ข้อมูลคลาดเคลื่อน
                  </option>
                  <option value="โฆษณาแฝง / สแปม">โฆษณาแฝง / สแปม</option>
                  <option value="ข้อความพาดพิงหรือละเมิดสิทธิ์สมาชิก">
                    ข้อความพาดพิงหรือละเมิดสิทธิ์สมาชิก
                  </option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#1c241e] mb-1">
                  รายละเอียดเพิ่มเติม:
                </label>
                <Textarea
                  rows={3}
                  value={postReportDetail}
                  onChange={(e) => setPostReportDetail(e.target.value)}
                  placeholder="ระบุข้อมูลเพื่อให้แอดมินตรวจสอบ..."
                  className="w-full rounded-lg border border-[#c5c9be] bg-white px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReportingPost(null)}
                  className="rounded-lg border border-[#c5c9be] bg-white px-3.5 py-2 font-bold text-[#3d473f]"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-700 px-4 py-2 font-bold text-white hover:bg-amber-800"
                >
                  ส่งรายงานกระทู้
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
