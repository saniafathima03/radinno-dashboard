import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, before, beforeEach } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'radinno-rules-test';
const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');

let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(RULES_PATH, 'utf8'),
    },
  });
});

after(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await setDoc(doc(db, 'users', 'admin-active'), {
      name: 'Admin User',
      username: 'admin',
      contact: 'admin@radinno.com',
      companyId: 'radinno-labs',
      role: 'admin',
      status: 'active',
    });

    await setDoc(doc(db, 'users', 'op-1'), {
      name: 'Operator One',
      username: 'op1',
      contact: '5551112222',
      companyId: 'radinno-labs',
      role: 'user',
      status: 'active',
    });

    await setDoc(doc(db, 'users', 'op-2'), {
      name: 'Operator Two',
      username: 'op2',
      contact: 'op2@radinno.com',
      companyId: 'radinno-labs',
      role: 'user',
      status: 'active',
    });

    await setDoc(doc(db, 'users', 'op-disabled'), {
      name: 'Disabled Operator',
      username: 'disabled_op',
      contact: 'disabled@radinno.com',
      companyId: 'radinno-labs',
      role: 'user',
      status: 'disabled',
    });

    await setDoc(doc(db, 'authLookup', 'u_op1'), {
      uid: 'op-1',
      authEmail: 'op1@users.radinno.local',
    });

    await setDoc(doc(db, 'authLookup', 'c_5551112222'), {
      uid: 'op-1',
      authEmail: 'op1@users.radinno.local',
    });

    await setDoc(doc(db, 'companies', 'radinno-labs'), {
      name: 'Radinno Labs',
    });

    await setDoc(doc(db, 'companies', 'radinno-labs', 'products', 'prod-1'), {
      productName: 'Radinno Ctrl-48V Pro',
      serialNumber: 'RL-PRD-2026-001',
      reviewStatus: 'pending',
      companyId: 'radinno-labs',
    });

    await setDoc(doc(db, 'companies', 'radinno-labs', 'tests', 'test-op1'), {
      serialNumber: 'CB-RL-001',
      result: 'PASS',
      companyId: 'radinno-labs',
      enteredByUid: 'op-1',
    });
    await setDoc(doc(db, 'companies', 'radinno-labs', 'tests', 'test-op2'), {
      serialNumber: 'CB-RL-002',
      result: 'FAIL',
      companyId: 'radinno-labs',
      enteredByUid: 'op-2',
    });

    await setDoc(doc(db, 'companies', 'radinno-labs', 'stats', '2026-12-08'), {
      date: '2026-12-08',
      total: 2,
      passed: 1,
      failed: 1,
    });

    await setDoc(doc(db, 'stations', 'radinno-station-1'), {
      name: 'Radinno EOL Line 1',
      companyId: 'radinno-labs',
      status: 'active',
    });
  });
});

test('unauthenticated users can only resolve single authLookup docs and cannot read operational data', async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(db, 'authLookup', 'u_op1')));
  await assertFails(getDocs(collection(db, 'authLookup')));
  await assertFails(getDoc(doc(db, 'users', 'op-1')));
  await assertFails(getDoc(doc(db, 'companies', 'radinno-labs', 'products', 'prod-1')));
  await assertFails(getDoc(doc(db, 'companies', 'radinno-labs', 'tests', 'test-op1')));
  await assertFails(getDoc(doc(db, 'stations', 'radinno-station-1')));
});

test('disabled users can read only their own user doc and cannot read or write telemetry/products', async () => {
  const db = testEnv.authenticatedContext('op-disabled').firestore();
  await assertSucceeds(getDoc(doc(db, 'users', 'op-disabled')));
  await assertFails(getDoc(doc(db, 'users', 'op-1')));
  await assertFails(getDoc(doc(db, 'companies', 'radinno-labs', 'products', 'prod-1')));
  await assertFails(getDoc(doc(db, 'companies', 'radinno-labs', 'tests', 'test-op1')));
  await assertFails(getDoc(doc(db, 'companies', 'radinno-labs', 'stats', '2026-12-08')));
  await assertFails(getDoc(doc(db, 'stations', 'radinno-station-1')));
});

test('operator signup locks role=user, status=active, companyId=radinno-labs', async () => {
  const db = testEnv.authenticatedContext('new-op').firestore();

  await assertSucceeds(
    setDoc(doc(db, 'users', 'new-op'), {
      name: 'New Operator',
      username: 'newop',
      contact: '9998887777',
      email: 'newop@users.radinno.local',
      companyId: 'radinno-labs',
      role: 'user',
      status: 'active',
    })
  );

  await assertFails(
    setDoc(doc(db, 'users', 'escalate-op'), {
      name: 'Attacker',
      username: 'attacker',
      contact: 'attacker@radinno.com',
      companyId: 'radinno-labs',
      role: 'admin',
      status: 'active',
    })
  );
});

test('active operators can read products, update review fields, and submit tests, without creating/deleting products', async () => {
  const db = testEnv.authenticatedContext('op-1').firestore();

  await assertSucceeds(getDocs(collection(db, 'companies', 'radinno-labs', 'products')));
  await assertSucceeds(
    updateDoc(doc(db, 'companies', 'radinno-labs', 'products', 'prod-1'), {
      reviewStatus: 'PASS',
      reviewedByUids: ['op-1'],
      reviewedUserCount: 1,
      passCount: 1,
      failCount: 0,
      lastTestedByUid: 'op-1',
      lastTestedByName: 'Operator One',
      lastTestId: 'test-new',
    })
  );

  // Operators cannot tamper with productName/serialNumber or create/delete products
  await assertFails(
    updateDoc(doc(db, 'companies', 'radinno-labs', 'products', 'prod-1'), {
      productName: 'Tampered',
    })
  );
  await assertFails(
    setDoc(doc(db, 'companies', 'radinno-labs', 'products', 'prod-new'), {
      productName: 'Unauthorized',
      serialNumber: 'X-1',
    })
  );
  await assertFails(deleteDoc(doc(db, 'companies', 'radinno-labs', 'products', 'prod-1')));

  await assertSucceeds(
    setDoc(doc(db, 'companies', 'radinno-labs', 'tests', 'test-new'), {
      serialNumber: 'RL-PRD-2026-001',
      result: 'PASS',
      companyId: 'radinno-labs',
      enteredByUid: 'op-1',
    })
  );
  await assertSucceeds(
    setDoc(doc(db, 'companies', 'radinno-labs', 'stats', '2026-12-08'), {
      date: '2026-12-08',
      total: 3,
      passed: 2,
      failed: 1,
    })
  );
  await assertSucceeds(
    getDocs(
      query(
        collection(db, 'companies', 'radinno-labs', 'tests'),
        where('enteredByUid', '==', 'op-1')
      )
    )
  );
  await assertSucceeds(
    getDocs(query(collection(db, 'stations'), where('companyId', '==', 'radinno-labs')))
  );

  // Cannot read another operator's test entry or full company test list, or write stations/users
  await assertFails(getDoc(doc(db, 'companies', 'radinno-labs', 'tests', 'test-op2')));
  await assertFails(getDocs(collection(db, 'companies', 'radinno-labs', 'tests')));
  await assertFails(updateDoc(doc(db, 'users', 'op-1'), { role: 'admin' }));
  await assertFails(deleteDoc(doc(db, 'users', 'op-1')));
  await assertFails(deleteDoc(doc(db, 'authLookup', 'u_op1')));
  await assertFails(updateDoc(doc(db, 'stations', 'radinno-station-1'), { status: 'disabled' }));
});

test('active admin can manage products, read all tests/users/stations, and write everywhere', async () => {
  const db = testEnv.authenticatedContext('admin-active').firestore();

  const allTests = await assertSucceeds(
    getDocs(collection(db, 'companies', 'radinno-labs', 'tests'))
  );
  assert.equal(allTests.size, 2);

  await assertSucceeds(
    setDoc(doc(db, 'companies', 'radinno-labs', 'products', 'prod-2'), {
      productName: 'Radinno Drive-72V Max',
      serialNumber: 'RL-PRD-2026-002',
      reviewStatus: 'pending',
      companyId: 'radinno-labs',
    })
  );
  await assertSucceeds(deleteDoc(doc(db, 'companies', 'radinno-labs', 'products', 'prod-2')));

  await assertSucceeds(getDocs(collection(db, 'users')));
  await assertSucceeds(updateDoc(doc(db, 'users', 'op-1'), { status: 'disabled' }));
  await assertSucceeds(updateDoc(doc(db, 'stations', 'radinno-station-1'), { status: 'disabled' }));

  const deleteUserBatch = writeBatch(db);
  deleteUserBatch.delete(doc(db, 'users', 'op-1'));
  deleteUserBatch.delete(doc(db, 'authLookup', 'u_op1'));
  deleteUserBatch.delete(doc(db, 'authLookup', 'c_5551112222'));
  await assertSucceeds(deleteUserBatch.commit());
});
