import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Company, Station } from '@/types/domain';

export function subscribeCompanies(
  onData: (companies: Company[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'companies'), orderBy('name', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Company[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: typeof data.name === 'string' ? data.name : d.id,
          slug: typeof data.slug === 'string' ? data.slug : d.id,
          createdAt: data.createdAt,
        };
      });
      onData(list);
    },
    (error) => onError(error)
  );
}

export async function getCompanyById(companyId: string): Promise<Company | null> {
  if (!companyId) return null;
  const snap = await getDoc(doc(db, 'companies', companyId));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    id: snap.id,
    name: typeof data.name === 'string' ? data.name : snap.id,
    slug: typeof data.slug === 'string' ? data.slug : snap.id,
    createdAt: data.createdAt,
  };
}

export async function getStationsForCompany(companyId: string): Promise<Station[]> {
  const q = query(collection(db, 'stations'), where('companyId', '==', companyId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: typeof data.name === 'string' ? data.name : d.id,
      companyId: typeof data.companyId === 'string' ? data.companyId : companyId,
      status: data.status === 'disabled' ? 'disabled' : 'active',
      createdAt: data.createdAt,
    };
  });
}
