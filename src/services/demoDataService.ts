import {
  collection,
  doc,
  getDocs,
  runTransaction,
  serverTimestamp,
  Timestamp,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import { COMPANY_ID, COMPANY_NAME, COMPANY_PREFIX } from '@/lib/companyConfig';
import { formatDateKey } from '@/lib/dateUtils';
import { db } from '@/lib/firebase';
import { getStationsForCompany } from '@/services/companyService';
import { seedRandomDemoProducts } from '@/services/productService';
import { applyTestToDailyStat } from '@/services/statsAggregator';
import type { BoardStatus, BoardTestRecord, DailyStat, TestResult } from '@/types/domain';

export interface DemoGenerationProgress {
  stage: string;
  completed: number;
  total: number;
}

export interface DemoGenerationSummary {
  companyName: string;
  stationsCount: number;
  testsCount: number;
  passedCount: number;
  failedCount: number;
  statsDocsCount: number;
}

const RADINNO_STATIONS = [
  { id: 'radinno-station-1', name: 'Radinno EOL Line 1' },
  { id: 'radinno-station-2', name: 'Radinno EOL Line 2' },
  { id: 'radinno-station-3', name: 'Radinno Rework Bench' },
] as const;

const TOTAL_DEMO_TESTS = 500;
const PRODUCT_MODELS = [
  'Radinno Ctrl-48V Pro',
  'Radinno Ctrl-48V Pro',
  'Radinno Ctrl-48V Pro',
  'Radinno Drive-72V Max',
  'Radinno Drive-72V Max',
  'Radinno Eco-36V Lite',
  'Radinno Eco-36V Lite',
  'Radinno Torque-S4 Hub',
  'Radinno Mini-X2 Board',
  'Radinno Fleet-Link V3',
  'Radinno BMS-Core 60V',
  'Radinno Servo-Drive V2',
] as const;
const HW_VERSIONS = ['HW-v2.1', 'HW-v2.4', 'HW-v3.0', 'HW-v3.2'] as const;
const FW_VERSIONS = ['FW-1.4.2', 'FW-1.5.0', 'FW-1.6.1', 'FW-2.0.0'] as const;
const PASS_DISPLAY_CHECKS = [
  'OK - OLED & LEDs',
  'OK - All Segments Verified',
  'OK - Backlight & Contrast Pass',
] as const;
const FAIL_DISPLAY_CHECKS = [
  'FAIL - Display I2C Timeout',
  'FAIL - Dead Pixel Row',
  'FAIL - Dim Backlight Rail',
] as const;

function randomBetween(min: number, max: number, decimals = 1): number {
  const value = min + Math.random() * (max - min);
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function pickBoardStatus(isRetry = false): BoardStatus {
  if (isRetry) return 'Rework';
  const roll = Math.random();
  if (roll < 0.78) return 'Production';
  if (roll < 0.9) return 'Prototype';
  return 'Rework';
}

function generateTelemetryValues(forceResult?: 'PASS' | 'FAIL'): {
  batteryVoltage_V: number;
  motorSpeed_rpm: number;
  displayCheck: string;
  throttleSpeed_rpm: number;
  brake: number;
  result: TestResult;
} {
  const isFail = forceResult ? forceResult === 'FAIL' : Math.random() < 0.06;

  if (!isFail) {
    const motorSpeed = Math.round(randomBetween(2850, 3480, 0));
    return {
      batteryVoltage_V: randomBetween(47.4, 54.4, 2),
      motorSpeed_rpm: motorSpeed,
      displayCheck: pickRandom(PASS_DISPLAY_CHECKS),
      throttleSpeed_rpm: Math.round(motorSpeed * randomBetween(0.9, 0.98, 3)),
      brake: randomBetween(94.0, 100.0, 1),
      result: 'PASS',
    };
  }

  const failureMode = Math.floor(Math.random() * 4);
  const motorSpeed =
    failureMode === 1 ? Math.round(randomBetween(450, 1650, 0)) : Math.round(randomBetween(2800, 3400, 0));

  return {
    batteryVoltage_V:
      failureMode === 0 ? randomBetween(38.5, 42.9, 2) : randomBetween(47.5, 54.1, 2),
    motorSpeed_rpm: motorSpeed,
    displayCheck:
      failureMode === 2 ? pickRandom(FAIL_DISPLAY_CHECKS) : pickRandom(PASS_DISPLAY_CHECKS),
    throttleSpeed_rpm:
      failureMode === 1
        ? Math.round(randomBetween(400, 1400, 0))
        : Math.round(motorSpeed * randomBetween(0.9, 0.97, 3)),
    brake: failureMode === 3 ? randomBetween(12.0, 41.5, 1) : randomBetween(93.5, 99.8, 1),
    result: 'FAIL',
  };
}

function generateRealisticTimestamp(index: number, total: number, now: Date): Date {
  const ratio = index / Math.max(1, total - 1);
  let daysAgo: number;
  if (ratio < 0.06) {
    daysAgo = 0;
  } else if (ratio < 0.2) {
    daysAgo = Math.floor(Math.random() * 6) + 1;
  } else if (ratio < 0.38) {
    daysAgo = Math.floor(Math.random() * 24) + 7;
  } else {
    daysAgo = Math.floor(Math.random() * 334) + 31;
  }

  const date = new Date(now);
  date.setDate(now.getDate() - daysAgo);
  const hour = 7 + Math.floor(Math.random() * 12);
  const minute = Math.floor(Math.random() * 60);
  const second = Math.floor(Math.random() * 60);
  date.setHours(hour, minute, second, 0);

  if (date > now) {
    return new Date(now.getTime() - Math.floor(Math.random() * 3600 * 1000));
  }
  return date;
}

async function deleteCollectionRefs(refs: DocumentReference[]) {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const ref of refs.slice(i, i + CHUNK_SIZE)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}

export async function generateDemoData(
  onProgress?: (progress: DemoGenerationProgress) => void
): Promise<DemoGenerationSummary> {
  const now = new Date();
  let totalPassed = 0;
  let totalFailed = 0;

  onProgress?.({
    stage: `Cleaning previous ${COMPANY_NAME} demo records...`,
    completed: 0,
    total: TOTAL_DEMO_TESTS,
  });

  const [existingTestsSnap, existingStatsSnap] = await Promise.all([
    getDocs(collection(db, 'companies', COMPANY_ID, 'tests')),
    getDocs(collection(db, 'companies', COMPANY_ID, 'stats')),
  ]);
  await deleteCollectionRefs([
    ...existingTestsSnap.docs.map((d) => d.ref),
    ...existingStatsSnap.docs.map((d) => d.ref),
  ]);

  onProgress?.({
    stage: `Setting up ${COMPANY_NAME} & stations...`,
    completed: 0,
    total: TOTAL_DEMO_TESTS,
  });

  const setupBatch = writeBatch(db);
  setupBatch.set(doc(db, 'companies', COMPANY_ID), {
    name: COMPANY_NAME,
    slug: COMPANY_ID,
    createdAt: serverTimestamp(),
  });
  for (const station of RADINNO_STATIONS) {
    setupBatch.set(doc(db, 'stations', station.id), {
      name: station.name,
      companyId: COMPANY_ID,
      status: 'active',
      createdAt: serverTimestamp(),
    });
  }
  await setupBatch.commit();

  interface PendingWrite {
    ref: DocumentReference;
    data: Record<string, unknown>;
  }
  const allWrites: PendingWrite[] = [];
  const dailyStatsMap = new Map<string, DailyStat>();
  const recentFailedSerials: Array<{
    serialNumber: string;
    qrCode: string;
    productName: string;
    hwVersion: string;
    fwVersion: string;
    failedAt: Date;
  }> = [];

  for (let i = 0; i < TOTAL_DEMO_TESTS; i += 1) {
    const shouldRework = recentFailedSerials.length > 0 && i % 18 === 0;
    const reworkSource = shouldRework ? recentFailedSerials.shift() : undefined;

    const testedDate = reworkSource
      ? new Date(
          Math.min(
            now.getTime() - 60_000,
            reworkSource.failedAt.getTime() + (2 + Math.floor(Math.random() * 48)) * 3600 * 1000
          )
        )
      : generateRealisticTimestamp(i, TOTAL_DEMO_TESTS, now);

    const productName = reworkSource?.productName ?? pickRandom(PRODUCT_MODELS);
    const hwVersion = reworkSource?.hwVersion ?? pickRandom(HW_VERSIONS);
    const fwVersion = reworkSource?.fwVersion ?? pickRandom(FW_VERSIONS);
    const boardStatus = pickBoardStatus(Boolean(reworkSource));
    const serialNumSeq = String(100100 + i).padStart(6, '0');
    const serialNumber = reworkSource?.serialNumber ?? `CB-${COMPANY_PREFIX}-${serialNumSeq}`;
    const qrCode =
      reworkSource?.qrCode ?? `QR-${COMPANY_PREFIX}-${testedDate.getFullYear()}-${serialNumSeq}`;
    const station = pickRandom(RADINNO_STATIONS);

    const telemetry = generateTelemetryValues(reworkSource ? 'PASS' : undefined);
    if (telemetry.result === 'FAIL') {
      recentFailedSerials.push({
        serialNumber,
        qrCode,
        productName,
        hwVersion,
        fwVersion,
        failedAt: testedDate,
      });
      totalFailed += 1;
    } else {
      totalPassed += 1;
    }

    const dateKey = formatDateKey(testedDate);
    const updatedStat = applyTestToDailyStat(dailyStatsMap.get(dateKey), {
      date: dateKey,
      result: telemetry.result,
      batteryVoltage_V: telemetry.batteryVoltage_V,
      motorSpeed_rpm: telemetry.motorSpeed_rpm,
      throttleSpeed_rpm: telemetry.throttleSpeed_rpm,
      hwVersion,
      fwVersion,
      productName,
    });
    dailyStatsMap.set(dateKey, updatedStat);

    const testRef = doc(collection(db, 'companies', COMPANY_ID, 'tests'));
    allWrites.push({
      ref: testRef,
      data: {
        testedAt: Timestamp.fromDate(testedDate),
        qrCode,
        serialNumber,
        productName,
        hwVersion,
        boardStatus,
        fwVersion,
        batteryVoltage_V: telemetry.batteryVoltage_V,
        motorSpeed_rpm: telemetry.motorSpeed_rpm,
        displayCheck: telemetry.displayCheck,
        throttleSpeed_rpm: telemetry.throttleSpeed_rpm,
        brake: telemetry.brake,
        result: telemetry.result,
        companyId: COMPANY_ID,
        stationId: station.id,
      },
    });
  }

  for (const [dateKey, stat] of dailyStatsMap.entries()) {
    allWrites.push({
      ref: doc(db, 'companies', COMPANY_ID, 'stats', dateKey),
      data: {
        date: stat.date,
        total: stat.total,
        passed: stat.passed,
        failed: stat.failed,
        batteryVoltage_V: stat.batteryVoltage_V,
        motorSpeed_rpm: stat.motorSpeed_rpm,
        throttleSpeed_rpm: stat.throttleSpeed_rpm,
        hwVersions: stat.hwVersions,
        fwVersions: stat.fwVersions,
        products: stat.products ?? {},
      },
    });
  }

  const CHUNK_SIZE = 400;
  for (let i = 0; i < allWrites.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = allWrites.slice(i, i + CHUNK_SIZE);
    for (const item of slice) {
      batch.set(item.ref, item.data);
    }
    await batch.commit();

    onProgress?.({
      stage: `Writing tests & daily stats (${Math.min(i + slice.length, allWrites.length)}/${allWrites.length} documents)...`,
      completed: Math.min(TOTAL_DEMO_TESTS, i + slice.length),
      total: TOTAL_DEMO_TESTS,
    });
  }

  await seedRandomDemoProducts(50);

  return {
    companyName: COMPANY_NAME,
    stationsCount: RADINNO_STATIONS.length,
    testsCount: TOTAL_DEMO_TESTS,
    passedCount: totalPassed,
    failedCount: totalFailed,
    statsDocsCount: dailyStatsMap.size,
  };
}

export async function simulateLiveTest(
  outcomeMode: 'auto' | 'PASS' | 'FAIL' = 'auto'
): Promise<BoardTestRecord> {
  const stations = await getStationsForCompany(COMPANY_ID);
  const activeStations = stations.filter((s) => s.status === 'active');
  const chosenStation =
    activeStations.length > 0
      ? pickRandom(activeStations)
      : stations.length > 0
        ? stations[0]
        : null;

  const stationId = chosenStation?.id ?? RADINNO_STATIONS[0].id;
  const now = new Date();
  const dateKey = formatDateKey(now);
  const serialSuffix = String(Math.floor(100000 + Math.random() * 899999));

  const productName = pickRandom(PRODUCT_MODELS);
  const hwVersion = pickRandom(HW_VERSIONS);
  const fwVersion = pickRandom(FW_VERSIONS);
  const boardStatus = pickBoardStatus(false);
  const telemetry = generateTelemetryValues(outcomeMode === 'auto' ? undefined : outcomeMode);
  const testedAt = Timestamp.fromDate(now);

  const testRef = doc(collection(db, 'companies', COMPANY_ID, 'tests'));
  const statRef = doc(db, 'companies', COMPANY_ID, 'stats', dateKey);

  const newRecord: Omit<BoardTestRecord, 'id'> = {
    testedAt,
    qrCode: `QR-${COMPANY_PREFIX}-${now.getFullYear()}-${serialSuffix}`,
    serialNumber: `CB-${COMPANY_PREFIX}-${serialSuffix}`,
    productName,
    hwVersion,
    boardStatus,
    fwVersion,
    batteryVoltage_V: telemetry.batteryVoltage_V,
    motorSpeed_rpm: telemetry.motorSpeed_rpm,
    displayCheck: telemetry.displayCheck,
    throttleSpeed_rpm: telemetry.throttleSpeed_rpm,
    brake: telemetry.brake,
    result: telemetry.result,
    companyId: COMPANY_ID,
    stationId,
  };

  await runTransaction(db, async (transaction) => {
    const statSnap = await transaction.get(statRef);
    const currentStat = statSnap.exists() ? (statSnap.data() as DailyStat) : undefined;
    const nextStat = applyTestToDailyStat(currentStat, {
      date: dateKey,
      result: newRecord.result,
      batteryVoltage_V: newRecord.batteryVoltage_V,
      motorSpeed_rpm: newRecord.motorSpeed_rpm,
      throttleSpeed_rpm: newRecord.throttleSpeed_rpm,
      hwVersion: newRecord.hwVersion,
      fwVersion: newRecord.fwVersion,
      productName,
    });

    transaction.set(testRef, newRecord);
    transaction.set(statRef, nextStat);
  });

  return {
    id: testRef.id,
    ...newRecord,
  };
}
