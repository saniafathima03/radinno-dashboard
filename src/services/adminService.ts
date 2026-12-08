import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { COMPANY_ID } from '@/lib/companyConfig';
import { db } from '@/lib/firebase';
import type { Station, StationStatus, UserProfile, UserRole, UserStatus } from '@/types/domain';

export function subscribeUsers(
  onData: (users: UserProfile[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'users'), orderBy('name', 'asc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const users: UserProfile[] = snapshot.docs.map((docSnap) => {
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
          companyId: typeof data.companyId === 'string' && data.companyId ? data.companyId : COMPANY_ID,
          role: data.role === 'admin' ? 'admin' : 'user',
          status: data.status === 'disabled' ? 'disabled' : 'active',
          createdAt: data.createdAt,
        };
      });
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
