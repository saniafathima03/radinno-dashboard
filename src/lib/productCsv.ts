import type { BoardStatus } from '@/types/domain';

export interface ParsedProductRow {
  productName: string;
  serialNumber: string;
  qrCode?: string;
  batchNumber?: string;
  hwVersion?: string;
  fwVersion?: string;
  boardStatus?: BoardStatus;
  notes?: string;
}

export interface ProductCsvParseResult {
  validRows: ParsedProductRow[];
  errors: string[];
}

export function downloadProductCsvTemplate(): void {
  const headers = [
    'productName',
    'serialNumber',
    'qrCode',
    'batchNumber',
    'hwVersion',
    'fwVersion',
    'boardStatus',
    'notes',
  ];
  const sampleRows = [
    [
      'Radinno Ctrl-48V Pro',
      'RL-2026-1001',
      'QR-RL-2026-1001',
      'BATCH-26A',
      'HW-v3.0',
      'FW-1.6.1',
      'Production',
      'Standard 48V brushless controller',
    ],
    [
      'Radinno Drive-72V Max',
      'RL-2026-1002',
      '',
      '',
      '',
      '',
      '',
      'Only productName and serialNumber are required',
    ],
  ];

  const csv = [headers, ...sampleRows]
    .map((row) =>
      row
        .map((cell) => (/[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell))
        .join(',')
    )
    .join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'radinno-labs-products-template.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function parseCsvMatrix(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function resolveColumnIndex(headers: string[], aliases: string[]): number {
  const normalizedHeaders = headers.map(normalizeHeader);
  for (const alias of aliases) {
    const idx = normalizedHeaders.indexOf(alias);
    if (idx !== -1) return idx;
  }
  return -1;
}

function normalizeBoardStatus(raw?: string): BoardStatus {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'prototype') return 'Prototype';
  if (v === 'rework') return 'Rework';
  return 'Production';
}

export function parseProductsCsv(csvText: string): ProductCsvParseResult {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return {
      validRows: [],
      errors: ['CSV must include a header row and at least one product row.'],
    };
  }

  const headers = matrix[0];
  const nameIdx = resolveColumnIndex(headers, ['productname', 'product', 'name']);
  const serialIdx = resolveColumnIndex(headers, ['serialnumber', 'serial', 'sn']);

  if (nameIdx === -1 || serialIdx === -1) {
    return {
      validRows: [],
      errors: [
        'Missing required columns: "productName" and "serialNumber". Download the sample CSV template for the expected headers.',
      ],
    };
  }

  const qrIdx = resolveColumnIndex(headers, ['qrcode', 'qr', 'barcode']);
  const batchIdx = resolveColumnIndex(headers, ['batchnumber', 'batch', 'lot']);
  const hwIdx = resolveColumnIndex(headers, ['hwversion', 'hw', 'hardwareversion']);
  const fwIdx = resolveColumnIndex(headers, ['fwversion', 'fw', 'firmwareversion']);
  const statusIdx = resolveColumnIndex(headers, ['boardstatus', 'status']);
  const notesIdx = resolveColumnIndex(headers, ['notes', 'note', 'description']);

  const validRows: ParsedProductRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < matrix.length; i += 1) {
    const row = matrix[i];
    const rowNum = i + 1;
    const productName = (row[nameIdx] ?? '').trim();
    const serialNumber = (row[serialIdx] ?? '').trim();

    if (!productName && !serialNumber) continue;

    if (!productName || !serialNumber) {
      errors.push(`Row ${rowNum}: both productName and serialNumber are required.`);
      continue;
    }

    const qrCode = qrIdx !== -1 ? (row[qrIdx] ?? '').trim() : '';
    const batchNumber = batchIdx !== -1 ? (row[batchIdx] ?? '').trim() : '';
    const hwVersion = hwIdx !== -1 ? (row[hwIdx] ?? '').trim() : '';
    const fwVersion = fwIdx !== -1 ? (row[fwIdx] ?? '').trim() : '';
    const boardStatusRaw = statusIdx !== -1 ? (row[statusIdx] ?? '').trim() : '';
    const notes = notesIdx !== -1 ? (row[notesIdx] ?? '').trim() : '';

    validRows.push({
      productName,
      serialNumber,
      ...(qrCode ? { qrCode } : {}),
      ...(batchNumber ? { batchNumber } : {}),
      ...(hwVersion ? { hwVersion } : {}),
      ...(fwVersion ? { fwVersion } : {}),
      boardStatus: normalizeBoardStatus(boardStatusRaw),
      ...(notes ? { notes } : {}),
    });
  }

  return { validRows, errors };
}
