import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  Timestamp,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { COMPANY_ID, COMPANY_PREFIX } from '@/lib/companyConfig';
import { formatDateKey } from '@/lib/dateUtils';
import { db } from '@/lib/firebase';
import type { ParsedProductRow } from '@/lib/productCsv';
import { applyTestToDailyStat } from '@/services/statsAggregator';
import type {
  BoardStatus,
  BoardTestRecord,
  DailyStat,
  Product,
  ProductReviewStatus,
  TestResult,
} from '@/types/domain';

function normalizeReviewStatus(raw: unknown): ProductReviewStatus {
  if (raw === 'PASS' || raw === 'FAIL') return raw;
  return 'pending';
}

function normalizeBoardStatus(raw: unknown): BoardStatus {
  if (raw === 'Prototype' || raw === 'Rework') return raw;
  return 'Production';
}

function mapProductDoc(id: string, data: Record<string, unknown>): Product {
  const reviewedByUids = Array.isArray(data.reviewedByUids)
    ? data.reviewedByUids.filter((u): u is string => typeof u === 'string' && u.length > 0)
    : typeof data.lastTestedByUid === 'string' && data.lastTestedByUid
      ? [data.lastTestedByUid]
      : [];
  const reviewedUserCount =
    typeof data.reviewedUserCount === 'number'
      ? data.reviewedUserCount
      : reviewedByUids.length;
  const passCount = typeof data.passCount === 'number' ? data.passCount : 0;
  const failCount = typeof data.failCount === 'number' ? data.failCount : 0;

  return {
    id,
    productName: typeof data.productName === 'string' ? data.productName : '',
    serialNumber: typeof data.serialNumber === 'string' ? data.serialNumber : '',
    qrCode: typeof data.qrCode === 'string' && data.qrCode ? data.qrCode : undefined,
    batchNumber: typeof data.batchNumber === 'string' && data.batchNumber ? data.batchNumber : undefined,
    hwVersion: typeof data.hwVersion === 'string' && data.hwVersion ? data.hwVersion : undefined,
    fwVersion: typeof data.fwVersion === 'string' && data.fwVersion ? data.fwVersion : undefined,
    boardStatus: normalizeBoardStatus(data.boardStatus),
    notes: typeof data.notes === 'string' && data.notes ? data.notes : undefined,
    reviewStatus: normalizeReviewStatus(data.reviewStatus),
    reviewedByUids,
    reviewedUserCount,
    passCount,
    failCount,
    lastTestedAt: (data.lastTestedAt as Timestamp | null | undefined) ?? null,
    lastTestedByUid: typeof data.lastTestedByUid === 'string' ? data.lastTestedByUid : null,
    lastTestedByName: typeof data.lastTestedByName === 'string' ? data.lastTestedByName : null,
    lastTestId: typeof data.lastTestId === 'string' ? data.lastTestId : null,
    companyId: typeof data.companyId === 'string' ? data.companyId : COMPANY_ID,
    createdAt: data.createdAt as Timestamp | undefined,
  };
}

export function subscribeProducts(
  onData: (products: Product[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'companies', COMPANY_ID, 'products'),
    (snapshot) => {
      const products = snapshot.docs
        .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() ?? 0;
          const bTime = b.createdAt?.toMillis?.() ?? 0;
          if (bTime !== aTime) return bTime - aTime;
          return a.serialNumber.localeCompare(b.serialNumber);
        });
      onData(products);
    },
    (err) => onError(err)
  );
}

export function subscribeProductById(
  productId: string,
  onData: (product: Product | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'companies', COMPANY_ID, 'products', productId),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
      } else {
        onData(mapProductDoc(snapshot.id, snapshot.data() as Record<string, unknown>));
      }
    },
    (err) => onError(err)
  );
}

export async function createProduct(input: ParsedProductRow): Promise<string> {
  const docRef = await addDoc(collection(db, 'companies', COMPANY_ID, 'products'), {
    productName: input.productName.trim(),
    serialNumber: input.serialNumber.trim(),
    qrCode: input.qrCode?.trim() || '',
    batchNumber: input.batchNumber?.trim() || '',
    hwVersion: input.hwVersion?.trim() || '',
    fwVersion: input.fwVersion?.trim() || '',
    boardStatus: input.boardStatus ?? 'Production',
    notes: input.notes?.trim() || '',
    reviewStatus: 'pending' as ProductReviewStatus,
    reviewedByUids: [],
    reviewedUserCount: 0,
    passCount: 0,
    failCount: 0,
    lastTestedAt: null,
    lastTestedByUid: null,
    lastTestedByName: null,
    lastTestId: null,
    companyId: COMPANY_ID,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function bulkCreateProducts(rows: ParsedProductRow[]): Promise<number> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const item of rows.slice(i, i + CHUNK_SIZE)) {
      const ref = doc(collection(db, 'companies', COMPANY_ID, 'products'));
      batch.set(ref, {
        productName: item.productName.trim(),
        serialNumber: item.serialNumber.trim(),
        qrCode: item.qrCode?.trim() || '',
        batchNumber: item.batchNumber?.trim() || '',
        hwVersion: item.hwVersion?.trim() || '',
        fwVersion: item.fwVersion?.trim() || '',
        boardStatus: item.boardStatus ?? 'Production',
        notes: item.notes?.trim() || '',
        reviewStatus: 'pending' as ProductReviewStatus,
        reviewedByUids: [],
        reviewedUserCount: 0,
        passCount: 0,
        failCount: 0,
        lastTestedAt: null,
        lastTestedByUid: null,
        lastTestedByName: null,
        lastTestId: null,
        companyId: COMPANY_ID,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
  return rows.length;
}

export async function deleteProduct(productId: string): Promise<void> {
  await deleteDoc(doc(db, 'companies', COMPANY_ID, 'products', productId));
}

export async function deleteProductsBatch(productIds: string[]): Promise<number> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < productIds.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const id of productIds.slice(i, i + CHUNK_SIZE)) {
      batch.delete(doc(db, 'companies', COMPANY_ID, 'products', id));
    }
    await batch.commit();
  }
  return productIds.length;
}

const PRODUCT_MODELS = [
  'Radinno Ctrl-48V Pro',
  'Radinno Drive-72V Max',
  'Radinno Eco-36V Lite',
  'Radinno Torque-S4 Hub',
  'Radinno Mini-X2 Board',
  'Radinno Fleet-Link V3',
  'Radinno BMS-Core 60V',
  'Radinno Servo-Drive V2',
] as const;

const BATCH_CODES = ['BATCH-26A', 'BATCH-26B', 'BATCH-26C', 'BATCH-26D', 'BATCH-26E', 'BATCH-26F'] as const;
const HW_LIST = ['HW-v2.1', 'HW-v2.4', 'HW-v3.0', 'HW-v3.2'] as const;
const FW_LIST = ['FW-1.4.2', 'FW-1.5.0', 'FW-1.6.1', 'FW-2.0.0'] as const;
const SAMPLE_NOTES = [
  'Standard end-of-line verification batch',
  'Thermal calibration check required',
  'MOSFET gate driver inspection',
  'High-torque inverter assembly',
  'Fleet telemetry module verified',
  '',
] as const;

function pickRandomItem<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export async function seedRandomDemoProducts(count = 50): Promise<number> {
  const year = new Date().getFullYear();
  const runTag = String(Date.now()).slice(-4);
  const CHUNK_SIZE = 400;

  for (let start = 0; start < count; start += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const end = Math.min(count, start + CHUNK_SIZE);

    for (let i = start; i < end; i += 1) {
      const seq = String(i + 1).padStart(3, '0');
      const serialNumber = `RL-PRD-${year}-${runTag}${seq}`;
      const qrCode = `QR-${COMPANY_PREFIX}-${year}-${runTag}${seq}`;
      const roll = Math.random();
      const boardStatus: BoardStatus =
        roll < 0.78 ? 'Production' : roll < 0.9 ? 'Prototype' : 'Rework';

      const ref = doc(collection(db, 'companies', COMPANY_ID, 'products'));
      batch.set(ref, {
        productName: pickRandomItem(PRODUCT_MODELS),
        serialNumber,
        qrCode,
        batchNumber: pickRandomItem(BATCH_CODES),
        hwVersion: pickRandomItem(HW_LIST),
        fwVersion: pickRandomItem(FW_LIST),
        boardStatus,
        notes: pickRandomItem(SAMPLE_NOTES),
        reviewStatus: 'pending' as ProductReviewStatus,
        reviewedByUids: [],
        reviewedUserCount: 0,
        passCount: 0,
        failCount: 0,
        lastTestedAt: null,
        lastTestedByUid: null,
        lastTestedByName: null,
        lastTestId: null,
        companyId: COMPANY_ID,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  }

  return count;
}

export interface SubmitProductReviewInput {
  product: Product;
  result: TestResult;
  stationId: string;
  hwVersion: string;
  fwVersion: string;
  boardStatus: BoardStatus;
  batteryVoltage_V: number;
  motorSpeed_rpm: number;
  throttleSpeed_rpm: number;
  brake: number;
  displayCheck: string;
  comment?: string;
  enteredByUid: string;
  enteredByName: string;
}

export async function submitProductReview(
  input: SubmitProductReviewInput
): Promise<BoardTestRecord> {
  const now = new Date();
  const dateKey = formatDateKey(now);
  const testedAt = Timestamp.fromDate(now);

  const testRef = doc(collection(db, 'companies', COMPANY_ID, 'tests'));
  const statRef = doc(db, 'companies', COMPANY_ID, 'stats', dateKey);
  const productRef = doc(db, 'companies', COMPANY_ID, 'products', input.product.id);

  const qrCode =
    input.product.qrCode?.trim() ||
    `QR-${COMPANY_PREFIX}-${now.getFullYear()}-${input.product.serialNumber}`;

  const testData: Omit<BoardTestRecord, 'id'> = {
    testedAt,
    qrCode,
    serialNumber: input.product.serialNumber,
    hwVersion: input.hwVersion.trim() || 'HW-v3.0',
    boardStatus: input.boardStatus,
    fwVersion: input.fwVersion.trim() || 'FW-1.6.1',
    batteryVoltage_V: input.batteryVoltage_V,
    motorSpeed_rpm: input.motorSpeed_rpm,
    displayCheck: input.displayCheck.trim() || (input.result === 'PASS' ? 'OK - OLED & LEDs' : 'FAIL - Inspection Rejected'),
    throttleSpeed_rpm: input.throttleSpeed_rpm,
    brake: input.brake,
    result: input.result,
    companyId: COMPANY_ID,
    stationId: input.stationId,
    productId: input.product.id,
    productName: input.product.productName,
    comment: input.comment?.trim() || '',
    enteredByUid: input.enteredByUid,
    enteredByName: input.enteredByName,
  };

  await runTransaction(db, async (transaction) => {
    const [statSnap, productSnap] = await Promise.all([
      transaction.get(statRef),
      transaction.get(productRef),
    ]);
    if (!productSnap.exists()) {
      throw new Error('This product was removed by an administrator and can no longer be reviewed.');
    }

    const currentStat = statSnap.exists() ? (statSnap.data() as DailyStat) : undefined;
    const nextStat = applyTestToDailyStat(currentStat, {
      date: dateKey,
      result: testData.result,
      batteryVoltage_V: testData.batteryVoltage_V,
      motorSpeed_rpm: testData.motorSpeed_rpm,
      throttleSpeed_rpm: testData.throttleSpeed_rpm,
      hwVersion: testData.hwVersion,
      fwVersion: testData.fwVersion,
      productName: input.product.productName,
    });

    const existingData = productSnap.exists() ? productSnap.data() : {};
    const existingUids = Array.isArray(existingData.reviewedByUids)
      ? existingData.reviewedByUids.filter((u): u is string => typeof u === 'string' && u.length > 0)
      : [];
    const nextReviewedByUids = existingUids.includes(input.enteredByUid)
      ? existingUids
      : [...existingUids, input.enteredByUid];
    const currentPassCount =
      typeof existingData.passCount === 'number' ? existingData.passCount : 0;
    const currentFailCount =
      typeof existingData.failCount === 'number' ? existingData.failCount : 0;

    transaction.set(testRef, testData);
    transaction.set(statRef, nextStat);
    transaction.update(productRef, {
      reviewStatus: testData.result,
      reviewedByUids: nextReviewedByUids,
      reviewedUserCount: nextReviewedByUids.length,
      passCount: currentPassCount + (testData.result === 'PASS' ? 1 : 0),
      failCount: currentFailCount + (testData.result === 'FAIL' ? 1 : 0),
      lastTestedAt: testedAt,
      lastTestedByUid: input.enteredByUid,
      lastTestedByName: input.enteredByName,
      lastTestId: testRef.id,
    });
  });

  return {
    id: testRef.id,
    ...testData,
  };
}
