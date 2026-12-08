import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  where,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type {
  BoardStatus,
  BoardTestRecord,
  DailyStat,
  MetricAggregate,
  ProductStatBreakdown,
} from '@/types/domain';

function parseMetricAggregate(raw: unknown): MetricAggregate {
  if (!raw || typeof raw !== 'object') {
    return { min: 0, max: 0, avg: 0, sum: 0 };
  }
  const obj = raw as Record<string, unknown>;
  return {
    min: typeof obj.min === 'number' ? obj.min : 0,
    max: typeof obj.max === 'number' ? obj.max : 0,
    avg: typeof obj.avg === 'number' ? obj.avg : 0,
    sum: typeof obj.sum === 'number' ? obj.sum : 0,
  };
}

function parseVersionMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      result[key] = val;
    }
  }
  return result;
}

function parseProductsMap(raw: unknown): Record<string, ProductStatBreakdown> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, ProductStatBreakdown> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      result[key] = {
        total: typeof obj.total === 'number' ? obj.total : 0,
        passed: typeof obj.passed === 'number' ? obj.passed : 0,
        failed: typeof obj.failed === 'number' ? obj.failed : 0,
      };
    }
  }
  return result;
}

function normalizeBoardStatus(raw: unknown): BoardStatus {
  if (raw === 'Prototype' || raw === 'Rework') return raw;
  return 'Production';
}

export function mapBoardTestDoc(
  docSnap: QueryDocumentSnapshot,
  fallbackCompanyId: string
): BoardTestRecord {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    testedAt: data.testedAt as Timestamp,
    qrCode: typeof data.qrCode === 'string' ? data.qrCode : '',
    serialNumber: typeof data.serialNumber === 'string' ? data.serialNumber : '',
    hwVersion: typeof data.hwVersion === 'string' ? data.hwVersion : '',
    boardStatus: normalizeBoardStatus(data.boardStatus),
    fwVersion: typeof data.fwVersion === 'string' ? data.fwVersion : '',
    batteryVoltage_V: typeof data.batteryVoltage_V === 'number' ? data.batteryVoltage_V : 0,
    motorSpeed_rpm: typeof data.motorSpeed_rpm === 'number' ? data.motorSpeed_rpm : 0,
    displayCheck: typeof data.displayCheck === 'string' ? data.displayCheck : '',
    throttleSpeed_rpm: typeof data.throttleSpeed_rpm === 'number' ? data.throttleSpeed_rpm : 0,
    brake: typeof data.brake === 'number' ? data.brake : 0,
    result: data.result === 'FAIL' ? 'FAIL' : 'PASS',
    companyId: typeof data.companyId === 'string' ? data.companyId : fallbackCompanyId,
    stationId: typeof data.stationId === 'string' ? data.stationId : '',
    productId: typeof data.productId === 'string' ? data.productId : undefined,
    productName: typeof data.productName === 'string' ? data.productName : undefined,
    comment: typeof data.comment === 'string' && data.comment ? data.comment : undefined,
    enteredByUid: typeof data.enteredByUid === 'string' ? data.enteredByUid : undefined,
    enteredByName: typeof data.enteredByName === 'string' ? data.enteredByName : undefined,
  };
}

export function subscribeStatsRange(
  companyId: string,
  startKey: string,
  endKey: string,
  onData: (stats: DailyStat[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const statsQuery = query(
    collection(db, 'companies', companyId, 'stats'),
    where('date', '>=', startKey),
    where('date', '<=', endKey),
    orderBy('date', 'asc')
  );

  return onSnapshot(
    statsQuery,
    (snapshot) => {
      const stats: DailyStat[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          date: typeof data.date === 'string' ? data.date : docSnap.id,
          total: typeof data.total === 'number' ? data.total : 0,
          passed: typeof data.passed === 'number' ? data.passed : 0,
          failed: typeof data.failed === 'number' ? data.failed : 0,
          batteryVoltage_V: parseMetricAggregate(data.batteryVoltage_V),
          motorSpeed_rpm: parseMetricAggregate(data.motorSpeed_rpm),
          throttleSpeed_rpm: parseMetricAggregate(data.throttleSpeed_rpm),
          hwVersions: parseVersionMap(data.hwVersions),
          fwVersions: parseVersionMap(data.fwVersions),
          products: parseProductsMap(data.products),
        };
      });
      onData(stats);
    },
    (err) => onError(err)
  );
}

export function subscribeTestsRange(
  companyId: string,
  startDate: Date,
  endDate: Date,
  onData: (records: BoardTestRecord[], truncated: boolean) => void,
  onError: (err: Error) => void,
  maxRecords = 1000
): Unsubscribe {
  const testsQuery = query(
    collection(db, 'companies', companyId, 'tests'),
    where('testedAt', '>=', Timestamp.fromDate(startDate)),
    where('testedAt', '<=', Timestamp.fromDate(endDate)),
    orderBy('testedAt', 'desc'),
    limit(maxRecords + 1)
  );

  return onSnapshot(
    testsQuery,
    (snapshot) => {
      const truncated = snapshot.docs.length > maxRecords;
      const docs = truncated ? snapshot.docs.slice(0, maxRecords) : snapshot.docs;
      const records = docs.map((docSnap) => mapBoardTestDoc(docSnap, companyId));
      onData(records, truncated);
    },
    (err) => onError(err)
  );
}

export function subscribeBoardHistory(
  companyId: string,
  serialNumber: string,
  onData: (records: BoardTestRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  // Single-field where query avoids requiring a composite Firestore index; sort newest-first client-side.
  const historyQuery = query(
    collection(db, 'companies', companyId, 'tests'),
    where('serialNumber', '==', serialNumber)
  );

  return onSnapshot(
    historyQuery,
    (snapshot) => {
      const records = snapshot.docs
        .map((docSnap) => mapBoardTestDoc(docSnap, companyId))
        .sort((a, b) => (b.testedAt?.toMillis?.() ?? 0) - (a.testedAt?.toMillis?.() ?? 0));
      onData(records);
    },
    (err) => onError(err)
  );
}
