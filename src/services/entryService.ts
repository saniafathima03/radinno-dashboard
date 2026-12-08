import {
  collection,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { COMPANY_ID } from '@/lib/companyConfig';
import { db } from '@/lib/firebase';
import { mapBoardTestDoc } from '@/services/dashboardService';
import type { BoardTestRecord } from '@/types/domain';

export function subscribeUserSubmittedTests(
  uid: string,
  onData: (records: BoardTestRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'companies', COMPANY_ID, 'tests'),
    where('enteredByUid', '==', uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs
        .map((docSnap) => mapBoardTestDoc(docSnap, COMPANY_ID))
        .sort((a, b) => (b.testedAt?.toMillis?.() ?? 0) - (a.testedAt?.toMillis?.() ?? 0));
      onData(records);
    },
    (err) => onError(err)
  );
}
