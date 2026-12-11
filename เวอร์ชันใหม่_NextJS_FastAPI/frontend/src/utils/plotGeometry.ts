import type { FarmPlot, LatLngTuple } from '@/types/thunglom';

/**
 * จัดรูปแบบขนาดพื้นที่แบบย่อสำหรับป้ายบนหมุดแปลงนา
 * ถ้าขนาดเล็กกว่า 1 ไร่ ให้แสดงเป็น "งาน / ตร.ว." แทน "0 ไร่"
 */
export function formatCompactThaiArea(rai: number, ngan: number, wah: number): string {
  if (rai > 0) return `${rai} ไร่`;
  if (ngan > 0) return wah > 0 ? `${ngan} งาน ${wah} ตร.ว.` : `${ngan} งาน`;
  return `${wah} ตร.ว.`;
}

/**
 * จัดรูปแบบขนาดพื้นที่แบบเต็มเฉพาะหน่วยที่มีค่า
 */
export function formatDynamicThaiArea(rai: number, ngan: number, wah: number): string {
  const parts: string[] = [];
  if (rai > 0) parts.push(`${rai} ไร่`);
  if (ngan > 0) parts.push(`${ngan} งาน`);
  if (wah > 0 || parts.length === 0) parts.push(`${wah} ตร.ว.`);
  return parts.join(' ');
}

function getBounds(points: LatLngTuple[]): {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
} {
  let minLat = Number.POSITIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;
  let minLng = Number.POSITIVE_INFINITY;
  let maxLng = Number.NEGATIVE_INFINITY;
  for (const [lat, lng] of points) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }
  return { minLat, maxLat, minLng, maxLng };
}

function isPointStrictlyInsidePolygon(point: LatLngTuple, polygon: LatLngTuple[]): boolean {
  const [px, py] = point;
  // ถ้าจุดตรงกับ vertex ของ polygon ถือว่าแตะขอบ ไม่ใช่ซ้อนทับข้างใน
  for (const [vx, vy] of polygon) {
    if (Math.abs(px - vx) < 1e-8 && Math.abs(py - vy) < 1e-8) {
      return false;
    }
  }

  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];

    // เช็คว่าอยู่บนขอบเส้นพอดีหรือไม่
    const cross = (py - yi) * (xj - xi) - (px - xi) * (yj - yi);
    if (Math.abs(cross) < 1e-11) {
      const minX = Math.min(xi, xj) - 1e-8;
      const maxX = Math.max(xi, xj) + 1e-8;
      const minY = Math.min(yi, yj) - 1e-8;
      const maxY = Math.max(yi, yj) + 1e-8;
      if (px >= minX && px <= maxX && py >= minY && py <= maxY) {
        return false;
      }
    }

    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function doSegmentsStrictlyIntersect(
  a1: LatLngTuple,
  a2: LatLngTuple,
  b1: LatLngTuple,
  b2: LatLngTuple
): boolean {
  const orient = (p: LatLngTuple, q: LatLngTuple, r: LatLngTuple) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);

  const d1 = orient(a1, a2, b1);
  const d2 = orient(a1, a2, b2);
  const d3 = orient(b1, b2, a1);
  const d4 = orient(b1, b2, a2);

  const eps = 1e-12;
  return (
    ((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) &&
    ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))
  );
}

function getCentroid(points: LatLngTuple[]): LatLngTuple {
  let sumLat = 0;
  let sumLng = 0;
  for (const [lat, lng] of points) {
    sumLat += lat;
    sumLng += lng;
  }
  return [sumLat / points.length, sumLng / points.length];
}

/**
 * ตรวจสอบว่า polygon 2 รูปมีพื้นที่ซ้อนทับกันหรือไม่
 */
export function doPolygonsOverlap(polyA: LatLngTuple[], polyB: LatLngTuple[]): boolean {
  if (polyA.length < 3 || polyB.length < 3) return false;

  const boxA = getBounds(polyA);
  const boxB = getBounds(polyB);
  if (
    boxA.maxLat <= boxB.minLat ||
    boxA.minLat >= boxB.maxLat ||
    boxA.maxLng <= boxB.minLng ||
    boxA.minLng >= boxB.maxLng
  ) {
    return false;
  }

  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      if (doSegmentsStrictlyIntersect(a1, a2, b1, b2)) {
        return true;
      }
    }
  }

  for (const pt of polyA) {
    if (isPointStrictlyInsidePolygon(pt, polyB)) return true;
  }
  for (const pt of polyB) {
    if (isPointStrictlyInsidePolygon(pt, polyA)) return true;
  }

  // เช็คจุดกึ่งกลางขอบและจุดศูนย์กลางเผื่อกรณีรูปทรงไขว้สมมาตร
  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    if (isPointStrictlyInsidePolygon([(a1[0] + a2[0]) / 2, (a1[1] + a2[1]) / 2], polyB)) {
      return true;
    }
  }
  for (let j = 0; j < polyB.length; j++) {
    const b1 = polyB[j];
    const b2 = polyB[(j + 1) % polyB.length];
    if (isPointStrictlyInsidePolygon([(b1[0] + b2[0]) / 2, (b1[1] + b2[1]) / 2], polyA)) {
      return true;
    }
  }

  if (isPointStrictlyInsidePolygon(getCentroid(polyA), polyB)) return true;
  if (isPointStrictlyInsidePolygon(getCentroid(polyB), polyA)) return true;

  return false;
}

/**
 * ค้นหาแปลงนาที่มีอยู่แล้วซึ่งทับซ้อนกับพิกัดที่กำลังสร้าง/แก้ไข
 */
export function findOverlappingPlot(
  candidatePoints: LatLngTuple[],
  plots: FarmPlot[],
  excludePlotId?: string
): FarmPlot | null {
  if (candidatePoints.length < 3) return null;
  for (const plot of plots) {
    if (excludePlotId && plot.id === excludePlotId) continue;
    if (plot.archived) continue;
    if (!plot.points || plot.points.length < 3) continue;
    if (doPolygonsOverlap(candidatePoints, plot.points)) {
      return plot;
    }
  }
  return null;
}
