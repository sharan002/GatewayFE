import { jsPDF } from 'jspdf';

export interface ReportKpiCard {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
}

export interface ReportChartItem {
  label: string;
  value: number;
  displayValue?: string;
  sublabel?: string;
  secondaryValue?: number;
  secondaryLabel?: string;
}

export interface ReportChartSpec {
  id: string;
  type: 'bar' | 'donut' | 'line' | 'funnel' | 'column';
  title: string;
  unit?: string;
  centerLabel?: string;
  centerValue?: string;
  primarySeriesLabel?: string;
  secondarySeriesLabel?: string;
  items: ReportChartItem[];
}

export interface MasterReportExportPayload {
  title: string;
  content: string;
  charts?: ReportChartSpec[];
  kpis?: ReportKpiCard[];
  period?: string;
  generatedBy?: string;
  createdAt?: Date | string;
}

const CHART_COLORS_HEX = [
  '#2563eb', // blue-600
  '#10b981', // emerald-500
  '#f59e0b', // amber-500
  '#8b5cf6', // violet-500
  '#ef4444', // red-500
  '#06b6d4', // cyan-500
  '#ec4899', // pink-500
  '#64748b', // slate-500
];

const CHART_COLORS_RGB: [number, number, number][] = [
  [37, 99, 235],
  [16, 185, 129],
  [245, 158, 11],
  [139, 92, 246],
  [239, 68, 68],
  [6, 182, 212],
  [236, 72, 153],
  [100, 116, 139],
];

type ToneKey = 'blue' | 'green' | 'red' | 'amber' | 'purple' | 'teal' | 'slate' | 'indigo';

const TONE_PALETTE: Record<ToneKey, { text: [number, number, number]; bg: [number, number, number]; border: [number, number, number]; hexBg: string; hexText: string; hexBorder: string }> = {
  blue:   { text: [29, 78, 216],  bg: [239, 246, 255], border: [191, 219, 254], hexBg: '#eff6ff', hexText: '#1d4ed8', hexBorder: '#bfdbfe' },
  green:  { text: [21, 128, 61],  bg: [240, 253, 244], border: [187, 247, 208], hexBg: '#f0fdf4', hexText: '#15803d', hexBorder: '#bbf7d0' },
  red:    { text: [185, 28, 28],  bg: [254, 242, 242], border: [254, 202, 202], hexBg: '#fef2f2', hexText: '#b91c1c', hexBorder: '#fecaca' },
  amber:  { text: [180, 83, 9],   bg: [255, 251, 235], border: [253, 230, 138], hexBg: '#fffbeb', hexText: '#b45309', hexBorder: '#fde68a' },
  purple: { text: [126, 34, 206], bg: [250, 245, 255], border: [233, 213, 255], hexBg: '#faf5ff', hexText: '#7e22ce', hexBorder: '#e9d5ff' },
  teal:   { text: [15, 118, 110], bg: [240, 253, 250], border: [153, 246, 228], hexBg: '#f0fdfa', hexText: '#0f766e', hexBorder: '#99f6e4' },
  slate:  { text: [51, 65, 85],   bg: [248, 250, 252], border: [226, 232, 240], hexBg: '#f8fafc', hexText: '#334155', hexBorder: '#e2e8f0' },
  indigo: { text: [67, 56, 202],  bg: [238, 242, 255], border: [199, 210, 254], hexBg: '#eef2ff', hexText: '#4338ca', hexBorder: '#c7d2fe' },
};

function resolveTone(tone?: string): ToneKey {
  if (tone && tone in TONE_PALETTE) return tone as ToneKey;
  return 'blue';
}

function sanitizeFilename(s: string): string {
  const clean = (s || 'CRM_Report')
    .replace(/^\/report\s*/i, '')
    .replace(/[^a-z0-9\-_]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return clean || 'CRM_Report';
}

function formatReportDate(input?: Date | string): string {
  const d = input ? new Date(input) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toLocaleString('en-IN');
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// jsPDF's built-in Helvetica font uses WinAnsiEncoding: replace unsupported Unicode
// glyphs (like ₹, • variants, emojis, smart quotes, em-dashes) cleanly.
function cleanPdfText(raw: string): string {
  return String(raw || '')
    .replace(/\s*\(\/leads\/[a-zA-Z0-9_-]+\)/g, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/₹\s*/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, '-')
    .replace(/→/g, '->')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function stripMarkdownForDoc(raw: string): string {
  return String(raw || '')
    .replace(/\s*\(\/leads\/[a-zA-Z0-9_-]+\)/g, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1');
}

type MdBlock =
  | { type: 'h1' | 'h2' | 'h3' | 'h4'; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'numbered'; num: string; text: string }
  | { type: 'quote'; text: string }
  | { type: 'hr' }
  | { type: 'paragraph'; text: string }
  | { type: 'table'; headers: string[]; rows: string[][] };

function parseReportMarkdown(content: string): MdBlock[] {
  const cleaned = String(content || '')
    .replace(/\s*\(\/leads\/[a-zA-Z0-9_-]+\)/g, '')
    .replace(/\[([^\]]+)\](?=\s*[:(\n\r]|$)/g, '$1');

  const lines = cleaned.split(/\r?\n/);
  const blocks: MdBlock[] = [];
  let tableBuffer: string[] = [];

  const splitPipeRow = (row: string) =>
    row
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());

  const flushTable = () => {
    if (tableBuffer.length < 2) {
      tableBuffer.forEach((l) => {
        if (l.trim()) blocks.push({ type: 'paragraph', text: l.trim() });
      });
      tableBuffer = [];
      return;
    }
    const headers = splitPipeRow(tableBuffer[0]).filter(
      (_, idx, arr) => !(idx === arr.length - 1 && arr[idx] === '')
    );
    const hasSeparator = /^[\s|:-]+$/.test(tableBuffer[1]);
    const dataLines = hasSeparator ? tableBuffer.slice(2) : tableBuffer.slice(1);
    const rows = dataLines.map((rowStr) => {
      const rawCols = splitPipeRow(rowStr);
      return headers.map((_, idx) => rawCols[idx] ?? '');
    });
    if (headers.length > 0) {
      blocks.push({ type: 'table', headers, rows });
    }
    tableBuffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      tableBuffer.push(trimmed);
      continue;
    }
    if (tableBuffer.length > 0) flushTable();

    if (!trimmed) continue;
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
    } else if (trimmed.startsWith('#### ')) {
      blocks.push({ type: 'h4', text: trimmed.replace(/^####\s*/, '') });
    } else if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'h3', text: trimmed.replace(/^###\s*/, '') });
    } else if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'h2', text: trimmed.replace(/^##\s*/, '') });
    } else if (trimmed.startsWith('# ')) {
      blocks.push({ type: 'h1', text: trimmed.replace(/^#\s*/, '') });
    } else if (trimmed.startsWith('> ')) {
      blocks.push({ type: 'quote', text: trimmed.replace(/^>\s*/, '') });
    } else {
      const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
      if (numMatch) {
        blocks.push({ type: 'numbered', num: numMatch[1], text: numMatch[2] });
      } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        blocks.push({ type: 'bullet', text: trimmed.replace(/^[-*]\s*/, '') });
      } else {
        blocks.push({ type: 'paragraph', text: trimmed });
      }
    }
  }
  if (tableBuffer.length > 0) flushTable();
  return blocks;
}

// ─── PDF Export (jsPDF with Vector Charts, KPI Cards & Paginated Tables) ─────

const PDF_W = 210;
const PDF_H = 297;
const PDF_MARGIN = 14;
const PDF_CONTENT_W = PDF_W - PDF_MARGIN * 2;
const PDF_BOTTOM_LIMIT = PDF_H - 16;

function pdfEnsureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > PDF_BOTTOM_LIMIT) {
    doc.addPage();
    return PDF_MARGIN;
  }
  return y;
}

function pdfDrawChart(doc: jsPDF, startY: number, chart: ReportChartSpec): number {
  const items = Array.isArray(chart.items) ? chart.items.filter((i) => i && i.label) : [];
  if (!items.length) return startY;

  let cardH = 54;
  if (chart.type === 'donut') {
    cardH = Math.max(52, 16 + items.length * 6.5);
  } else if (chart.type === 'bar' || chart.type === 'funnel') {
    cardH = Math.max(36, 16 + items.length * 8.5);
  } else if (chart.type === 'column') {
    cardH = 62;
  } else if (chart.type === 'line') {
    cardH = 56;
  }

  let y = pdfEnsureSpace(doc, startY, cardH + 6);

  // Card box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(PDF_MARGIN, y, PDF_CONTENT_W, cardH, 2, 2, 'FD');

  // Chart title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(cleanPdfText(chart.title), PDF_MARGIN + 4, y + 6.5);

  const innerTop = y + 11;

  if (chart.type === 'donut') {
    const cx = PDF_MARGIN + 24;
    const cy = innerTop + (cardH - 14) / 2;
    const outerR = 15.5;
    const innerR = 9.2;
    const total = items.reduce((s, it) => s + Math.max(0, Number(it.value) || 0), 0);

    if (total > 0) {
      let angle = -Math.PI / 2;
      items.forEach((it, idx) => {
        const val = Math.max(0, Number(it.value) || 0);
        if (val <= 0) return;
        const sweep = (val / total) * Math.PI * 2;
        const rgb = CHART_COLORS_RGB[idx % CHART_COLORS_RGB.length];
        doc.setFillColor(rgb[0], rgb[1], rgb[2]);

        const steps = Math.max(6, Math.ceil((sweep / (Math.PI * 2)) * 48));
        const pts: [number, number][] = [[cx, cy]];
        for (let s = 0; s <= steps; s++) {
          const a = angle + (sweep * s) / steps;
          pts.push([cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR]);
        }
        // Draw triangular fan slices
        for (let s = 1; s < pts.length - 1; s++) {
          doc.triangle(pts[0][0], pts[0][1], pts[s][0], pts[s][1], pts[s + 1][0], pts[s + 1][1], 'F');
        }
        angle += sweep;
      });
    } else {
      doc.setFillColor(226, 232, 240);
      doc.circle(cx, cy, outerR, 'F');
    }

    // Donut hole
    doc.setFillColor(248, 250, 252);
    doc.circle(cx, cy, innerR, 'F');

    if (chart.centerValue) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(15, 23, 42);
      const cv = cleanPdfText(chart.centerValue);
      doc.text(cv.slice(0, 14), cx, cy + (chart.centerLabel ? -0.5 : 1), { align: 'center' });
    }
    if (chart.centerLabel) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.5);
      doc.setTextColor(100, 116, 139);
      doc.text(cleanPdfText(chart.centerLabel).slice(0, 14), cx, cy + 3.8, { align: 'center' });
    }

    // Legend on right
    const legX = PDF_MARGIN + 48;
    const legW = PDF_CONTENT_W - 52;
    let ly = innerTop + 3;
    items.forEach((it, idx) => {
      const val = Math.max(0, Number(it.value) || 0);
      const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
      const rgb = CHART_COLORS_RGB[idx % CHART_COLORS_RGB.length];
      doc.setFillColor(rgb[0], rgb[1], rgb[2]);
      doc.circle(legX + 1.5, ly - 1, 1.3, 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text(cleanPdfText(it.label).slice(0, 34), legX + 5, ly);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      const valStr = `${cleanPdfText(it.displayValue || val.toLocaleString('en-IN'))} (${pct}%)`;
      doc.text(valStr, legX + legW, ly, { align: 'right' });
      ly += 6;
    });
  } else if (chart.type === 'bar') {
    const maxVal = Math.max(1, ...items.map((i) => Math.max(Number(i.value) || 0, Number(i.secondaryValue) || 0)));
    const barX = PDF_MARGIN + 4;
    const barW = PDF_CONTENT_W - 8;
    let by = innerTop + 2;
    items.forEach((it, idx) => {
      const val = Math.max(0, Number(it.value) || 0);
      const sec = Math.max(0, Number(it.secondaryValue) || 0);
      const rgb = CHART_COLORS_RGB[idx % CHART_COLORS_RGB.length];

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text(cleanPdfText(it.label).slice(0, 42), barX, by);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      const valText = cleanPdfText(it.displayValue || `${val.toLocaleString('en-IN')}${chart.unit === '%' ? '%' : ''}`);
      doc.text(valText, barX + barW, by, { align: 'right' });

      // Track
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(barX, by + 1.5, barW, 2.6, 1, 1, 'F');

      if (sec > 0) {
        const sw = Math.min(barW, (sec / maxVal) * barW);
        doc.setFillColor(203, 213, 225);
        doc.roundedRect(barX, by + 1.5, sw, 2.6, 1, 1, 'F');
      }

      if (val > 0) {
        const pw = Math.max(2.5, Math.min(barW, (val / maxVal) * barW));
        doc.setFillColor(rgb[0], rgb[1], rgb[2]);
        doc.roundedRect(barX, by + 1.5, pw, 2.6, 1, 1, 'F');
      }
      by += 8;
    });
  } else if (chart.type === 'funnel') {
    const maxVal = Math.max(1, ...items.map((i) => Math.max(0, Number(i.value) || 0)));
    const labelW = 40;
    const pctW = 14;
    const trackW = PDF_CONTENT_W - labelW - pctW - 12;
    const trackX = PDF_MARGIN + labelW + 6;
    let fy = innerTop + 2;

    items.forEach((it, idx) => {
      const val = Math.max(0, Number(it.value) || 0);
      const frac = val > 0 ? Math.max(0.16, val / maxVal) : 0.1;
      const pct = maxVal > 0 ? ((val / maxVal) * 100).toFixed(0) : '0';
      const rgb = CHART_COLORS_RGB[idx % CHART_COLORS_RGB.length];

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text(cleanPdfText(it.label).slice(0, 24), PDF_MARGIN + 4, fy + 3.8);

      const fw = frac * trackW;
      const fx = trackX + (trackW - fw) / 2;
      doc.setFillColor(rgb[0], rgb[1], rgb[2]);
      doc.roundedRect(fx, fy, fw, 5.2, 1.2, 1.2, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(255, 255, 255);
      doc.text(cleanPdfText(it.displayValue || val.toLocaleString('en-IN')), trackX + trackW / 2, fy + 3.7, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(`${pct}%`, PDF_MARGIN + PDF_CONTENT_W - 4, fy + 3.8, { align: 'right' });

      fy += 7.8;
    });
  } else if (chart.type === 'column') {
    const hasSecondary = items.some((i) => Number(i.secondaryValue) > 0);
    const maxVal = Math.max(1, ...items.map((i) => Math.max(Number(i.value) || 0, Number(i.secondaryValue) || 0)));

    if (hasSecondary) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      const legRight = PDF_MARGIN + PDF_CONTENT_W - 4;
      const secLabel = cleanPdfText(chart.secondarySeriesLabel || 'Target');
      const priLabel = cleanPdfText(chart.primarySeriesLabel || 'Primary');
      doc.setFillColor(148, 163, 184);
      doc.rect(legRight - 22, y + 4, 2.5, 2.5, 'F');
      doc.text(secLabel, legRight - 18.5, y + 6.2);
      doc.setFillColor(37, 99, 235);
      doc.rect(legRight - 50, y + 4, 2.5, 2.5, 'F');
      doc.text(priLabel, legRight - 46.5, y + 6.2);
    }

    const baseLineY = y + cardH - 12;
    const topPlotY = innerTop + 7;
    const plotH = baseLineY - topPlotY;
    const plotX = PDF_MARGIN + 6;
    const plotW = PDF_CONTENT_W - 12;

    // Baseline
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.line(plotX, baseLineY, plotX + plotW, baseLineY);

    const slotW = plotW / items.length;
    items.forEach((it, idx) => {
      const val = Math.max(0, Number(it.value) || 0);
      const sec = Math.max(0, Number(it.secondaryValue) || 0);
      const h1 = val > 0 ? Math.max(2, (val / maxVal) * plotH) : 0;
      const h2 = sec > 0 ? Math.max(2, (sec / maxVal) * plotH) : 0;
      const cx = plotX + slotW * idx + slotW / 2;
      const barW = Math.min(7, slotW * 0.28);
      const rgb = hasSecondary ? [37, 99, 235] : CHART_COLORS_RGB[idx % CHART_COLORS_RGB.length];

      if (hasSecondary) {
        if (h1 > 0) {
          doc.setFillColor(rgb[0], rgb[1], rgb[2]);
          doc.rect(cx - barW - 0.8, baseLineY - h1, barW, h1, 'F');
        }
        if (h2 > 0) {
          doc.setFillColor(148, 163, 184);
          doc.rect(cx + 0.8, baseLineY - h2, barW, h2, 'F');
        }
      } else if (h1 > 0) {
        doc.setFillColor(rgb[0], rgb[1], rgb[2]);
        doc.rect(cx - barW / 2, baseLineY - h1, barW, h1, 'F');
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(30, 41, 59);
      const valStr = cleanPdfText(it.displayValue || val.toLocaleString('en-IN')).slice(0, 14);
      const topBarY = baseLineY - Math.max(h1, h2);
      doc.text(valStr, cx, Math.max(topPlotY - 1.5, topBarY - 1.5), { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(71, 85, 105);
      doc.text(cleanPdfText(it.label).slice(0, 14), cx, baseLineY + 4.5, { align: 'center' });
      if (it.sublabel) {
        doc.setFontSize(5.5);
        doc.setTextColor(100, 116, 139);
        doc.text(cleanPdfText(it.sublabel).slice(0, 14), cx, baseLineY + 8.5, { align: 'center' });
      }
    });
  } else if (chart.type === 'line') {
    const plotX = PDF_MARGIN + 10;
    const plotW = PDF_CONTENT_W - 20;
    const topPlotY = innerTop + 6;
    const baseLineY = y + cardH - 10;
    const plotH = baseLineY - topPlotY;

    const vals = items.map((i) => Math.max(0, Number(i.value) || 0));
    const maxV = Math.max(1, ...vals);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(plotX, baseLineY, plotX + plotW, baseLineY);
    doc.line(plotX, topPlotY, plotX + plotW, topPlotY);

    const pts = vals.map((v, idx) => {
      const px = items.length === 1 ? plotX + plotW / 2 : plotX + (idx / (items.length - 1)) * plotW;
      const py = baseLineY - (v / maxV) * plotH;
      return { x: px, y: py, item: items[idx], v };
    });

    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(0.75);
    for (let i = 0; i < pts.length - 1; i++) {
      doc.line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    }

    pts.forEach((p) => {
      doc.setFillColor(37, 99, 235);
      doc.circle(p.x, p.y, 1.3, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(30, 41, 59);
      const valStr = cleanPdfText(p.item.displayValue || p.v.toLocaleString('en-IN')).slice(0, 14);
      doc.text(valStr, p.x, Math.max(topPlotY - 1, p.y - 2.5), { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(100, 116, 139);
      doc.text(cleanPdfText(p.item.label).slice(0, 12), p.x, baseLineY + 5, { align: 'center' });
    });
  }

  return y + cardH + 5;
}

function pdfDrawTable(doc: jsPDF, startY: number, headers: string[], rows: string[][]): number {
  if (!headers.length) return startY;
  const colCount = headers.length;

  // Compute proportional column widths based on max text length
  const weights = headers.map((h, cIdx) => {
    let maxLen = cleanPdfText(h).length;
    rows.slice(0, 20).forEach((r) => {
      const cellLen = cleanPdfText(r[cIdx] || '').length;
      if (cellLen > maxLen) maxLen = cellLen;
    });
    return Math.min(38, Math.max(8, maxLen));
  });
  const totalWeight = weights.reduce((s, w) => s + w, 0) || colCount;
  const colWidths = weights.map((w) => (w / totalWeight) * PDF_CONTENT_W);

  const cellPadX = 2;
  const lineH = 3.8;
  const fontSize = colCount >= 6 ? 6.8 : 7.5;

  const drawHeaderRow = (yPos: number): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(fontSize);
    const wrappedHeaders = headers.map((h, i) =>
      doc.splitTextToSize(cleanPdfText(h), Math.max(8, colWidths[i] - cellPadX * 2))
    );
    const maxLines = Math.max(1, ...wrappedHeaders.map((w) => w.length));
    const hH = maxLines * lineH + 3.5;

    doc.setFillColor(30, 41, 59);
    doc.setDrawColor(30, 41, 59);
    doc.rect(PDF_MARGIN, yPos, PDF_CONTENT_W, hH, 'FD');

    doc.setTextColor(255, 255, 255);
    let x = PDF_MARGIN;
    wrappedHeaders.forEach((lines, i) => {
      doc.text(lines, x + cellPadX, yPos + 4);
      x += colWidths[i];
    });
    return yPos + hH;
  };

  let y = pdfEnsureSpace(doc, startY, 18);
  y = drawHeaderRow(y);

  rows.forEach((row, rIdx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    const wrappedCells = headers.map((_, i) =>
      doc.splitTextToSize(cleanPdfText(row[i] || '-'), Math.max(8, colWidths[i] - cellPadX * 2))
    );
    const maxLines = Math.max(1, ...wrappedCells.map((w) => w.length));
    const rowH = maxLines * lineH + 3.2;

    if (y + rowH > PDF_BOTTOM_LIMIT) {
      doc.addPage();
      y = PDF_MARGIN;
      y = drawHeaderRow(y);
    }

    if (rIdx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.rect(PDF_MARGIN, y, PDF_CONTENT_W, rowH, 'FD');

    let x = PDF_MARGIN;
    wrappedCells.forEach((lines, i) => {
      doc.setFont('helvetica', i === 0 ? 'bold' : 'normal');
      doc.setTextColor(i === 0 ? 15 : 51, i === 0 ? 23 : 65, i === 0 ? 42 : 85);
      doc.text(lines, x + cellPadX, y + 3.8);
      x += colWidths[i];
    });
    y += rowH;
  });

  return y + 4.5;
}

export function exportMasterReportPdf(payload: MasterReportExportPayload): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const titleText = cleanPdfText(payload.title || 'CRM All-Round Performance Report');
  const periodText = cleanPdfText(payload.period || 'Live CRM Snapshot');
  const genTimeText = cleanPdfText(formatReportDate(payload.createdAt));
  const genByText = cleanPdfText(payload.generatedBy || 'Admin');

  // Header Banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  const titleLines = doc.splitTextToSize(titleText, PDF_CONTENT_W - 4).slice(0, 2);
  const headerH = 22 + titleLines.length * 5.8;

  doc.setFillColor(30, 58, 138); // Deep blue-900
  doc.rect(0, 0, PDF_W, headerH, 'F');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, headerH - 2, PDF_W, 2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(191, 219, 254);
  doc.text('MINMINI AI  |  ALL-ROUND PERFORMANCE REPORT', PDF_MARGIN, 8.5);

  doc.setFontSize(13.5);
  doc.setTextColor(255, 255, 255);
  doc.text(titleLines, PDF_MARGIN, 15.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(219, 234, 254);
  doc.text(`Period: ${periodText}   |   Generated: ${genTimeText}   |   By: ${genByText}`, PDF_MARGIN, headerH - 5);

  let y = headerH + 7;

  // KPI Statistics Grid
  const kpis = Array.isArray(payload.kpis) ? payload.kpis : [];
  if (kpis.length > 0) {
    const gap = 3.5;
    const cols = 3;
    const cardW = (PDF_CONTENT_W - gap * (cols - 1)) / cols;
    const cardH = 16.5;

    kpis.forEach((k, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const kx = PDF_MARGIN + col * (cardW + gap);
      const ky = y + row * (cardH + gap);
      const tone = TONE_PALETTE[resolveTone(k.tone)];

      doc.setFillColor(tone.bg[0], tone.bg[1], tone.bg[2]);
      doc.setDrawColor(tone.border[0], tone.border[1], tone.border[2]);
      doc.setLineWidth(0.25);
      doc.roundedRect(kx, ky, cardW, cardH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(tone.text[0], tone.text[1], tone.text[2]);
      doc.text(cleanPdfText(k.label).toUpperCase().slice(0, 28), kx + 3, ky + 5);

      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(cleanPdfText(k.value).slice(0, 24), kx + 3, ky + 10.8);

      if (k.sub) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        doc.setTextColor(100, 116, 139);
        doc.text(cleanPdfText(k.sub).slice(0, 34), kx + 3, ky + cardH - 2.3);
      }
    });

    const rowsCount = Math.ceil(kpis.length / cols);
    y += rowsCount * cardH + (rowsCount - 1) * gap + 7;
  }

  // Markdown Body (Explanations, Statistics, Tables)
  const blocks = parseReportMarkdown(payload.content);
  for (const b of blocks) {
    if (b.type === 'hr') {
      y = pdfEnsureSpace(doc, y, 5);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.line(PDF_MARGIN, y, PDF_MARGIN + PDF_CONTENT_W, y);
      y += 4;
    } else if (b.type === 'h1' || b.type === 'h2') {
      const txt = cleanPdfText(b.text);
      if (!txt) continue;
      y = pdfEnsureSpace(doc, y, 11);
      doc.setFillColor(37, 99, 235);
      doc.rect(PDF_MARGIN, y, 1.4, 5.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(txt, PDF_MARGIN + 3.5, y + 4.1);
      y += 7.5;
    } else if (b.type === 'h3' || b.type === 'h4') {
      const txt = cleanPdfText(b.text);
      if (!txt) continue;
      y = pdfEnsureSpace(doc, y, 9);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(30, 58, 138);
      doc.text(txt, PDF_MARGIN, y + 3.5);
      y += 6.2;
    } else if (b.type === 'table') {
      y = pdfDrawTable(doc, y, b.headers, b.rows);
    } else if (b.type === 'bullet' || b.type === 'numbered') {
      const txt = cleanPdfText(b.text);
      if (!txt) continue;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const wrapped = doc.splitTextToSize(txt, PDF_CONTENT_W - 7);
      const needed = wrapped.length * 4.1 + 1.5;
      y = pdfEnsureSpace(doc, y, needed);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(37, 99, 235);
      doc.text(b.type === 'numbered' ? `${b.num}.` : '-', PDF_MARGIN + 1, y + 3.2);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(wrapped, PDF_MARGIN + 6, y + 3.2);
      y += wrapped.length * 4.1 + 1.5;
    } else if (b.type === 'quote') {
      const txt = cleanPdfText(b.text);
      if (!txt) continue;
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.3);
      const wrapped = doc.splitTextToSize(txt, PDF_CONTENT_W - 8);
      const qH = wrapped.length * 4 + 4;
      y = pdfEnsureSpace(doc, y, qH + 3);
      doc.setFillColor(248, 250, 252);
      doc.rect(PDF_MARGIN, y, PDF_CONTENT_W, qH, 'F');
      doc.setFillColor(59, 130, 246);
      doc.rect(PDF_MARGIN, y, 1.2, qH, 'F');
      doc.setTextColor(71, 85, 105);
      doc.text(wrapped, PDF_MARGIN + 4, y + 4);
      y += qH + 3;
    } else {
      const txt = cleanPdfText(b.text);
      if (!txt) continue;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const wrapped = doc.splitTextToSize(txt, PDF_CONTENT_W);
      const needed = wrapped.length * 4.1 + 2;
      y = pdfEnsureSpace(doc, y, needed);
      doc.setTextColor(51, 65, 85);
      doc.text(wrapped, PDF_MARGIN, y + 3.2);
      y += wrapped.length * 4.1 + 2.2;
    }
  }

  // Analytics Graphs Section
  const charts = Array.isArray(payload.charts) ? payload.charts : [];
  if (charts.length > 0) {
    y = pdfEnsureSpace(doc, y, 14);
    doc.setFillColor(37, 99, 235);
    doc.rect(PDF_MARGIN, y, 1.4, 5.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Visual Analytics & Performance Graphs', PDF_MARGIN + 3.5, y + 4.1);
    y += 8;

    for (const ch of charts) {
      y = pdfDrawChart(doc, y, ch);
    }
  }

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(PDF_MARGIN, PDF_H - 11, PDF_W - PDF_MARGIN, PDF_H - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(148, 163, 184);
    doc.text('Minmini AI CRM Analytics Report', PDF_MARGIN, PDF_H - 7);
    doc.text(`Page ${p} of ${totalPages}`, PDF_W - PDF_MARGIN, PDF_H - 7, { align: 'right' });
  }

  const dateTag = new Date().toISOString().slice(0, 10);
  doc.save(`Minmini_Report_${sanitizeFilename(payload.title)}_${dateTag}.pdf`);
}

// ─── DOC Export (Word-compatible HTML + High-DPI Canvas PNG Graphs) ─────────

function renderChartToPngDataUrl(chart: ReportChartSpec): string | null {
  if (typeof document === 'undefined') return null;
  const items = Array.isArray(chart.items) ? chart.items.filter((i) => i && i.label) : [];
  if (!items.length) return null;

  const scale = 2;
  const W = 560;
  let H = 220;
  if (chart.type === 'donut') H = Math.max(210, 64 + items.length * 26);
  else if (chart.type === 'bar' || chart.type === 'funnel') H = Math.max(160, 64 + items.length * 34);
  else if (chart.type === 'column') H = 250;
  else if (chart.type === 'line') H = 230;

  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);

  // Background card
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(1, 1, W - 2, H - 2, 10);
  ctx.fill();
  ctx.stroke();

  // Title
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(chart.title, 16, 26);

  if (chart.type === 'donut') {
    const cx = 105;
    const cy = 38 + (H - 46) / 2;
    const outerR = 66;
    const innerR = 39;
    const total = items.reduce((s, it) => s + Math.max(0, Number(it.value) || 0), 0);

    if (total > 0) {
      let angle = -Math.PI / 2;
      items.forEach((it, idx) => {
        const val = Math.max(0, Number(it.value) || 0);
        if (val <= 0) return;
        const sweep = (val / total) * Math.PI * 2;
        ctx.fillStyle = CHART_COLORS_HEX[idx % CHART_COLORS_HEX.length];
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, outerR, angle, angle + sweep);
        ctx.closePath();
        ctx.fill();
        angle += sweep;
      });
    } else {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    if (chart.centerValue) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.fillText(chart.centerValue, cx, cy + (chart.centerLabel ? -2 : 4));
    }
    if (chart.centerLabel) {
      ctx.fillStyle = '#64748b';
      ctx.font = '10px Arial, sans-serif';
      ctx.fillText(chart.centerLabel, cx, cy + 13);
    }

    // Legend
    const lx = 200;
    let ly = 56;
    items.forEach((it, idx) => {
      const val = Math.max(0, Number(it.value) || 0);
      const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
      ctx.fillStyle = CHART_COLORS_HEX[idx % CHART_COLORS_HEX.length];
      ctx.beginPath();
      ctx.arc(lx + 5, ly - 4, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#334155';
      ctx.font = '11.5px Arial, sans-serif';
      ctx.fillText(it.label.slice(0, 32), lx + 16, ly);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11.5px Arial, sans-serif';
      ctx.fillText(`${it.displayValue || val.toLocaleString('en-IN')} (${pct}%)`, W - 18, ly);
      ly += 24;
    });
    ctx.textAlign = 'left';
  } else if (chart.type === 'bar') {
    const maxVal = Math.max(1, ...items.map((i) => Math.max(Number(i.value) || 0, Number(i.secondaryValue) || 0)));
    let by = 52;
    const barW = W - 36;
    items.forEach((it, idx) => {
      const val = Math.max(0, Number(it.value) || 0);
      const sec = Math.max(0, Number(it.secondaryValue) || 0);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#334155';
      ctx.font = '11.5px Arial, sans-serif';
      ctx.fillText(it.label.slice(0, 44), 18, by);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.fillText(it.displayValue || `${val.toLocaleString('en-IN')}${chart.unit === '%' ? '%' : ''}`, W - 18, by);

      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(18, by + 6, barW, 9, 4.5);
      ctx.fill();

      if (sec > 0) {
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.roundRect(18, by + 6, Math.min(barW, (sec / maxVal) * barW), 9, 4.5);
        ctx.fill();
      }
      if (val > 0) {
        ctx.fillStyle = CHART_COLORS_HEX[idx % CHART_COLORS_HEX.length];
        ctx.beginPath();
        ctx.roundRect(18, by + 6, Math.max(8, Math.min(barW, (val / maxVal) * barW)), 9, 4.5);
        ctx.fill();
      }
      by += 32;
    });
    ctx.textAlign = 'left';
  } else if (chart.type === 'funnel') {
    const maxVal = Math.max(1, ...items.map((i) => Math.max(0, Number(i.value) || 0)));
    let fy = 48;
    const trackX = 148;
    const trackW = W - 210;
    items.forEach((it, idx) => {
      const val = Math.max(0, Number(it.value) || 0);
      const frac = val > 0 ? Math.max(0.16, val / maxVal) : 0.1;
      const pct = maxVal > 0 ? ((val / maxVal) * 100).toFixed(0) : '0';
      const fw = frac * trackW;
      const fx = trackX + (trackW - fw) / 2;

      ctx.textAlign = 'left';
      ctx.fillStyle = '#334155';
      ctx.font = '11.5px Arial, sans-serif';
      ctx.fillText(it.label.slice(0, 20), 18, fy + 15);

      ctx.fillStyle = CHART_COLORS_HEX[idx % CHART_COLORS_HEX.length];
      ctx.beginPath();
      ctx.roundRect(fx, fy, fw, 22, 6);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.fillText(it.displayValue || val.toLocaleString('en-IN'), trackX + trackW / 2, fy + 15);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#64748b';
      ctx.font = '11px Arial, sans-serif';
      ctx.fillText(`${pct}%`, W - 18, fy + 15);
      fy += 32;
    });
    ctx.textAlign = 'left';
  } else if (chart.type === 'column') {
    const hasSecondary = items.some((i) => Number(i.secondaryValue) > 0);
    const maxVal = Math.max(1, ...items.map((i) => Math.max(Number(i.value) || 0, Number(i.secondaryValue) || 0)));
    const plotX = 24;
    const plotW = W - 48;
    const topY = 60;
    const baseY = H - 44;
    const plotH = baseY - topY;

    if (hasSecondary) {
      ctx.font = '10.5px Arial, sans-serif';
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(W - 180, 16, 10, 10);
      ctx.fillStyle = '#475569';
      ctx.fillText(chart.primarySeriesLabel || 'Primary', W - 166, 25);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(W - 95, 16, 10, 10);
      ctx.fillStyle = '#475569';
      ctx.fillText(chart.secondarySeriesLabel || 'Target', W - 81, 25);
    }

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotX, baseY);
    ctx.lineTo(plotX + plotW, baseY);
    ctx.stroke();

    const slotW = plotW / items.length;
    items.forEach((it, idx) => {
      const val = Math.max(0, Number(it.value) || 0);
      const sec = Math.max(0, Number(it.secondaryValue) || 0);
      const h1 = val > 0 ? Math.max(6, (val / maxVal) * plotH) : 0;
      const h2 = sec > 0 ? Math.max(6, (sec / maxVal) * plotH) : 0;
      const cx = plotX + slotW * idx + slotW / 2;
      const barW = Math.min(24, slotW * 0.28);

      if (hasSecondary) {
        if (h1 > 0) {
          ctx.fillStyle = '#2563eb';
          ctx.fillRect(cx - barW - 2, baseY - h1, barW, h1);
        }
        if (h2 > 0) {
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(cx + 2, baseY - h2, barW, h2);
        }
      } else if (h1 > 0) {
        ctx.fillStyle = CHART_COLORS_HEX[idx % CHART_COLORS_HEX.length];
        ctx.fillRect(cx - barW / 2, baseY - h1, barW, h1);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px Arial, sans-serif';
      ctx.fillText((it.displayValue || val.toLocaleString('en-IN')).slice(0, 14), cx, Math.max(topY - 6, baseY - Math.max(h1, h2) - 6));

      ctx.fillStyle = '#334155';
      ctx.font = '10.5px Arial, sans-serif';
      ctx.fillText(it.label.slice(0, 14), cx, baseY + 16);
      if (it.sublabel) {
        ctx.fillStyle = '#64748b';
        ctx.font = '9.5px Arial, sans-serif';
        ctx.fillText(it.sublabel.slice(0, 14), cx, baseY + 30);
      }
    });
    ctx.textAlign = 'left';
  } else if (chart.type === 'line') {
    const plotX = 36;
    const plotW = W - 72;
    const topY = 56;
    const baseY = H - 36;
    const plotH = baseY - topY;
    const vals = items.map((i) => Math.max(0, Number(i.value) || 0));
    const maxV = Math.max(1, ...vals);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotX, baseY);
    ctx.lineTo(plotX + plotW, baseY);
    ctx.moveTo(plotX, topY);
    ctx.lineTo(plotX + plotW, topY);
    ctx.stroke();

    const pts = vals.map((v, idx) => ({
      x: items.length === 1 ? plotX + plotW / 2 : plotX + (idx / (items.length - 1)) * plotW,
      y: baseY - (v / maxV) * plotH,
      item: items[idx],
      v,
    }));

    if (pts.length > 1) {
      const grad = ctx.createLinearGradient(0, topY, 0, baseY);
      grad.addColorStop(0, 'rgba(37, 99, 235, 0.24)');
      grad.addColorStop(1, 'rgba(37, 99, 235, 0.02)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, baseY);
      pts.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.lineTo(pts[pts.length - 1].x, baseY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    }

    pts.forEach((p) => {
      ctx.fillStyle = '#2563eb';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px Arial, sans-serif';
      ctx.fillText((p.item.displayValue || p.v.toLocaleString('en-IN')).slice(0, 14), p.x, Math.max(topY - 6, p.y - 10));

      ctx.fillStyle = '#64748b';
      ctx.font = '10px Arial, sans-serif';
      ctx.fillText(p.item.label.slice(0, 12), p.x, baseY + 18);
    });
    ctx.textAlign = 'left';
  }

  return canvas.toDataURL('image/png');
}

function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatHtmlInline(raw: string): string {
  const escaped = escapeHtml(stripMarkdownForDoc(raw));
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code style="background:#f1f5f9;padding:1px 4px;border-radius:3px;font-family:Consolas,monospace;font-size:9.5pt;">$1</code>');
}

export function exportMasterReportDoc(payload: MasterReportExportPayload): void {
  const titleText = escapeHtml(payload.title || 'CRM All-Round Performance Report');
  const periodText = escapeHtml(payload.period || 'Live CRM Snapshot');
  const genTimeText = escapeHtml(formatReportDate(payload.createdAt));
  const genByText = escapeHtml(payload.generatedBy || 'Admin');

  const kpis = Array.isArray(payload.kpis) ? payload.kpis : [];
  let kpiHtml = '';
  if (kpis.length > 0) {
    const rows: string[] = [];
    for (let i = 0; i < kpis.length; i += 3) {
      const slice = kpis.slice(i, i + 3);
      const cells = slice
        .map((k) => {
          const t = TONE_PALETTE[resolveTone(k.tone)];
          return `<td width="33%" style="padding:8px 10px;background:${t.hexBg};border:1px solid ${t.hexBorder};vertical-align:top;">
            <div style="font-size:8pt;font-weight:bold;color:${t.hexText};text-transform:uppercase;letter-spacing:0.4px;">${escapeHtml(k.label)}</div>
            <div style="font-size:13pt;font-weight:bold;color:#0f172a;margin:3px 0 2px 0;">${escapeHtml(k.value)}</div>
            ${k.sub ? `<div style="font-size:8pt;color:#64748b;">${escapeHtml(k.sub)}</div>` : ''}
          </td>`;
        })
        .join('');
      rows.push(`<tr>${cells}</tr>`);
    }
    kpiHtml = `<table width="100%" cellspacing="6" cellpadding="0" style="border-collapse:separate;margin:10px 0 14px 0;">${rows.join('')}</table>`;
  }

  const blocks = parseReportMarkdown(payload.content);
  const bodyParts: string[] = [];
  let inBulletList = false;

  const closeList = () => {
    if (inBulletList) {
      bodyParts.push('</ul>');
      inBulletList = false;
    }
  };

  for (const b of blocks) {
    if (b.type !== 'bullet') closeList();

    if (b.type === 'hr') {
      bodyParts.push('<hr style="border:none;border-top:1px solid #cbd5e1;margin:12px 0;" />');
    } else if (b.type === 'h1' || b.type === 'h2') {
      bodyParts.push(
        `<h2 style="font-size:13.5pt;color:#1e3a8a;border-left:4px solid #2563eb;padding-left:8px;margin:14px 0 6px 0;">${formatHtmlInline(b.text)}</h2>`
      );
    } else if (b.type === 'h3' || b.type === 'h4') {
      bodyParts.push(
        `<h3 style="font-size:11pt;color:#1e293b;margin:11px 0 5px 0;">${formatHtmlInline(b.text)}</h3>`
      );
    } else if (b.type === 'table') {
      const ths = b.headers
        .map(
          (h) =>
            `<th style="background:#1e293b;color:#ffffff;font-size:9pt;text-align:left;padding:6px 8px;border:1px solid #1e293b;">${formatHtmlInline(h)}</th>`
        )
        .join('');
      const trs = b.rows
        .map((r, rIdx) => {
          const bg = rIdx % 2 === 1 ? '#f8fafc' : '#ffffff';
          const tds = r
            .map(
              (c, cIdx) =>
                `<td style="background:${bg};color:#1e293b;font-size:9pt;padding:5px 8px;border:1px solid #cbd5e1;${cIdx === 0 ? 'font-weight:bold;' : ''}">${formatHtmlInline(c || '—')}</td>`
            )
            .join('');
          return `<tr>${tds}</tr>`;
        })
        .join('');
      bodyParts.push(
        `<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:8px 0 12px 0;"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`
      );
    } else if (b.type === 'bullet') {
      if (!inBulletList) {
        bodyParts.push('<ul style="margin:4px 0 8px 18px;padding:0;">');
        inBulletList = true;
      }
      bodyParts.push(`<li style="font-size:10pt;color:#334155;margin:3px 0;line-height:1.45;">${formatHtmlInline(b.text)}</li>`);
    } else if (b.type === 'numbered') {
      bodyParts.push(
        `<p style="font-size:10pt;color:#334155;margin:4px 0;line-height:1.45;"><strong style="color:#2563eb;">${escapeHtml(b.num)}.</strong> ${formatHtmlInline(b.text)}</p>`
      );
    } else if (b.type === 'quote') {
      bodyParts.push(
        `<div style="background:#f8fafc;border-left:3px solid #3b82f6;padding:6px 10px;margin:6px 0;font-style:italic;color:#475569;font-size:9.5pt;">${formatHtmlInline(b.text)}</div>`
      );
    } else {
      bodyParts.push(`<p style="font-size:10pt;color:#334155;margin:5px 0;line-height:1.5;">${formatHtmlInline(b.text)}</p>`);
    }
  }
  closeList();

  const charts = Array.isArray(payload.charts) ? payload.charts : [];
  let chartsHtml = '';
  if (charts.length > 0) {
    const rendered = charts
      .map((ch) => {
        const imgUrl = renderChartToPngDataUrl(ch);
        const rowsHtml = (ch.items || [])
          .map(
            (it) =>
              `<tr>
                <td style="padding:4px 8px;border:1px solid #e2e8f0;font-size:9pt;">${escapeHtml(it.label)}</td>
                <td style="padding:4px 8px;border:1px solid #e2e8f0;font-size:9pt;font-weight:bold;text-align:right;">${escapeHtml(it.displayValue || String(it.value ?? 0))}</td>
              </tr>`
          )
          .join('');
        return `<div style="margin:12px 0 16px 0;page-break-inside:avoid;">
          ${imgUrl ? `<img src="${imgUrl}" width="540" style="max-width:100%;height:auto;display:block;margin-bottom:6px;" alt="${escapeHtml(ch.title)}" />` : `<h4 style="font-size:10.5pt;color:#1e293b;margin:4px 0;">${escapeHtml(ch.title)}</h4>`}
          <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-top:4px;">
            <thead>
              <tr>
                <th style="background:#f1f5f9;color:#334155;font-size:8.5pt;text-align:left;padding:4px 8px;border:1px solid #e2e8f0;">Category</th>
                <th style="background:#f1f5f9;color:#334155;font-size:8.5pt;text-align:right;padding:4px 8px;border:1px solid #e2e8f0;">Value</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>`;
      })
      .join('');
    chartsHtml = `<h2 style="font-size:13.5pt;color:#1e3a8a;border-left:4px solid #2563eb;padding-left:8px;margin:16px 0 8px 0;">Visual Analytics &amp; Performance Graphs</h2>${rendered}`;
  }

  const docHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${titleText}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    body { font-family: Calibri, Arial, sans-serif; color: #1e293b; margin: 0; padding: 0; }
  </style>
</head>
<body>
  <table width="100%" cellspacing="0" cellpadding="0" style="background:#1e3a8a;color:#ffffff;border-collapse:collapse;margin-bottom:12px;">
    <tr>
      <td style="padding:14px 16px;">
        <div style="font-size:8.5pt;font-weight:bold;color:#bfdbfe;letter-spacing:0.6px;">MINMINI AI &bull; ALL-ROUND PERFORMANCE REPORT</div>
        <div style="font-size:16pt;font-weight:bold;color:#ffffff;margin:4px 0 6px 0;">${titleText}</div>
        <div style="font-size:9pt;color:#dbeafe;">Period: ${periodText} &nbsp;|&nbsp; Generated: ${genTimeText} &nbsp;|&nbsp; Prepared by: ${genByText}</div>
      </td>
    </tr>
  </table>
  ${kpiHtml}
  ${bodyParts.join('\n')}
  ${chartsHtml}
  <div style="margin-top:18px;padding-top:8px;border-top:1px solid #cbd5e1;font-size:8.5pt;color:#94a3b8;text-align:center;">
    Generated by Minmini AI CRM Analytics
  </div>
</body>
</html>`;

  const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `Minmini_Report_${sanitizeFilename(payload.title)}_${dateTag}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
