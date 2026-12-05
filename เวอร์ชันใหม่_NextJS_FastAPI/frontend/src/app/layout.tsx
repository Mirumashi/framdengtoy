import type { Metadata } from 'next';
import { IBM_Plex_Sans_Thai, Sarabun } from 'next/font/google';
import './globals.css';
import { ThungLomProvider } from '../context/ThungLomContext';

const sarabun = Sarabun({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sarabun',
  display: 'swap',
});

const ibmPlexSansThai = IBM_Plex_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-thai',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ระบบสารสนเทศการรับแจ้งปัญหาการทำนาและบริการชุมชน | Next.js GIS Workspace',
  description:
    'ระบบตรวจสอบข้อมูลพื้นที่เพาะปลูกรายแปลง บันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก และบริหารจัดการกลุ่มเมล็ดพันธุ์ข้าว',
  icons: {
    icon: '/images/thunglom-logo-dark.jpg',
    apple: '/images/thunglom-logo-dark.jpg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${sarabun.variable} ${ibmPlexSansThai.variable}`}>
      <body className="bg-[#f6f5f0] text-[#1c241e] antialiased selection:bg-[#1b5e20] selection:text-white">
        <ThungLomProvider>{children}</ThungLomProvider>
      </body>
    </html>
  );
}
