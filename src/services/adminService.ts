import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  query,
  type Unsubscribe,
} from 'firebase/firestore';
import { COMPANY_ID } from '@/lib/companyConfig';
import { db } from '@/lib/firebase';
import { normalizeContactKey, normalizeUsername } from '@/services/authService';
import type { Station, StationStatus, UserProfile, UserRole, UserStatus } from '@/types/domain';

export function subscribeUsers(
  onData: (users: UserProfile[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'users'),
    (snapshot) => {
      const users: UserProfile[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            uid: docSnap.id,
            name: typeof data.name === 'string' ? data.name : '',
            username: typeof data.username === 'string' ? data.username : '',
            contact:
              typeof data.contact === 'string'
                ? data.contact
                : typeof data.email === 'string'
                  ? data.email
                  : '',
            email: typeof data.email === 'string' ? data.email : '',
            companyId:
              typeof data.companyId === 'string' && data.companyId ? data.companyId : COMPANY_ID,
            role: (data.role === 'admin' ? 'admin' : 'user') as UserRole,
            status: (data.status === 'disabled' ? 'disabled' : 'active') as UserStatus,
            createdAt: data.createdAt,
          };
        })
        .sort((a, b) =>
          (a.name || a.username || a.contact).localeCompare(b.name || b.username || b.contact)
        );
      onData(users);
    },
    (err) => onError(err)
  );
}

export async function updateUserAccess(
  uid: string,
  updates: {
    role?: UserRole;
    status?: UserStatus;
  }
): Promise<void> {
  await updateDoc(doc(db, 'users', uid), updates);
}

export async function deleteUserAccount(user: UserProfile): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', user.uid));

  const usernameKey = user.username ? normalizeUsername(user.username) : '';
  if (usernameKey) {
    batch.delete(doc(db, 'authLookup', `u_${usernameKey}`));
  }

  const contactKey = user.contact ? normalizeContactKey(user.contact) : '';
  if (contactKey) {
    batch.delete(doc(db, 'authLookup', `c_${contactKey}`));
  }

  if (user.email && user.email !== user.contact) {
    const emailKey = normalizeContactKey(user.email);
    if (emailKey && emailKey !== contactKey) {
      batch.delete(doc(db, 'authLookup', `c_${emailKey}`));
    }
  }

  await batch.commit();
}

export function subscribeStations(
  onData: (stations: Station[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'stations'), where('companyId', '==', COMPANY_ID));

  return onSnapshot(
    q,
    (snapshot) => {
      const stations: Station[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            name: typeof data.name === 'string' ? data.name : docSnap.id,
            companyId: typeof data.companyId === 'string' ? data.companyId : COMPANY_ID,
            status: (data.status === 'disabled' ? 'disabled' : 'active') as StationStatus,
            createdAt: data.createdAt,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(stations);
    },
    (err) => onError(err)
  );
}

export async function createStation(name: string): Promise<string> {
  const docRef = await addDoc(collection(db, 'stations'), {
    name: name.trim(),
    companyId: COMPANY_ID,
    status: 'active' as StationStatus,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateStationStatus(
  stationId: string,
  status: StationStatus
): Promise<void> {
  await updateDoc(doc(db, 'stations', stationId), { status });
}
