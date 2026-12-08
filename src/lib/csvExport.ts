import type { BoardTestRecord } from '@/types/domain';

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula triggers when opening in Excel
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportTestRecordsToCsv(
  records: BoardTestRecord[],
  filenamePrefix: string
): void {
  const headers = [
    'Test ID',
    'Tested At (ISO)',
    'Product Name',
    'Serial Number',
    'QR Code',
    'Result',
    'Board Status',
    'HW Version',
    'FW Version',
    'Battery Voltage (V)',
    'Motor Speed (RPM)',
    'Throttle Speed (RPM)',
    'Brake',
    'Display Check',
    'Comment',
    'Entered By',
    'Station ID',
    'Company ID',
  ];

  const rows = records.map((r) => [
    r.id,
    r.testedAt?.toDate ? r.testedAt.toDate().toISOString() : '',
    r.productName ?? '',
    r.serialNumber,
    r.qrCode,
    r.result,
    r.boardStatus,
    r.hwVersion,
    r.fwVersion,
    r.batteryVoltage_V,
    r.motorSpeed_rpm,
    r.throttleSpeed_rpm,
    r.brake,
    r.displayCheck,
    r.comment ?? '',
    r.enteredByName ?? '',
    r.stationId,
    r.companyId,
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
    .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
