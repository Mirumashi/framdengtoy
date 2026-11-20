import type { Metadata } from 'next';
import './globals.css';
import { ThungLomProvider } from '../context/ThungLomContext';

export const metadata: Metadata = {
  title: 'ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 | Next.js GIS Workspace',
  description:
    'ระบบตรวจสอบข้อมูลพื้นที่เพาะปลูกรายแปลง บันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก และใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&family=Sarabun:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#f6f5f0] text-[#1c241e] antialiased selection:bg-[#1b5e20] selection:text-white">
        <ThungLomProvider>{children}</ThungLomProvider>
      </body>
    </html>
  );
}
