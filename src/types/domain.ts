import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'disabled';
export type StationStatus = 'active' | 'disabled';
export type BoardStatus = 'Production' | 'Prototype' | 'Rework';
export type TestResult = 'PASS' | 'FAIL';
export type ProductReviewStatus = 'pending' | 'PASS' | 'FAIL';
export type PeriodPreset = 'day' | 'week' | 'month' | 'year' | 'custom';

export interface UserProfile {
  uid: string;
  name: string;
  username: string;
  contact: string; // Phone number or email entered by user
  email: string; // Internal/auth email stored for reference
  companyId: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: Timestamp;
}

export interface Company {
  id: string;
  name: string;
  slug?: string;
  createdAt?: Timestamp;
}

export interface Station {
  id: string;
  name: string;
  companyId: string;
  status: StationStatus;
  createdAt?: Timestamp;
}

export interface Product {
  id: string;
  productName: string;
  serialNumber: string;
  qrCode?: string;
  batchNumber?: string;
  hwVersion?: string;
  fwVersion?: string;
  boardStatus?: BoardStatus;
  notes?: string;
  reviewStatus: ProductReviewStatus;
  reviewedByUids: string[];
  reviewedUserCount: number;
  passCount: number;
  failCount: number;
  lastTestedAt?: Timestamp | null;
  lastTestedByUid?: string | null;
  lastTestedByName?: string | null;
  lastTestId?: string | null;
  companyId: string;
  createdAt?: Timestamp;
}

export interface BoardTestRecord {
  id: string;
  testedAt: Timestamp;
  qrCode: string;
  serialNumber: string;
  hwVersion: string;
  boardStatus: BoardStatus;
  fwVersion: string;
  batteryVoltage_V: number;
  motorSpeed_rpm: number;
  displayCheck: string;
  throttleSpeed_rpm: number;
  brake: number;
  result: TestResult;
  companyId: string;
  stationId: string;
  productId?: string;
  productName?: string;
  comment?: string;
  enteredByUid?: string;
  enteredByName?: string;
}

export interface MetricAggregate {
  min: number;
  max: number;
  avg: number;
  sum: number;
}

export interface ProductStatBreakdown {
  total: number;
  passed: number;
  failed: number;
}

export interface DailyStat {
  date: string; // YYYY-MM-DD
  total: number;
  passed: number;
  failed: number;
  batteryVoltage_V: MetricAggregate;
  motorSpeed_rpm: MetricAggregate;
  throttleSpeed_rpm: MetricAggregate;
  hwVersions: Record<string, number>;
  fwVersions: Record<string, number>;
  products?: Record<string, ProductStatBreakdown>;
}
