import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { COMPANY_ID } from '@/lib/companyConfig';
import { auth, db } from '@/lib/firebase';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmailAddress(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
}

export function normalizeContactKey(value: string): string {
  const trimmed = value.trim().toLowerCase();
  if (isEmailAddress(trimmed)) {
    return trimmed.replace(/[^a-z0-9@._-]/g, '');
  }
  // Normalize phone digits/plus for consistent lookup across formatting
  const digits = trimmed.replace(/[^0-9+]/g, '');
  return digits || trimmed.replace(/[^a-z0-9]/g, '');
}

export async function registerUserAccount(input: {
  name: string;
  username: string;
  contact: string;
  password: string;
}): Promise<void> {
  const trimmedName = input.name.trim();
  const usernameKey = normalizeUsername(input.username);
  const trimmedContact = input.contact.trim();
  const contactKey = normalizeContactKey(trimmedContact);

  if (!trimmedName || !usernameKey || !trimmedContact || !input.password) {
    throw new Error('Please complete all fields.');
  }
  if (usernameKey.length < 3) {
    throw new Error('Username must contain at least 3 letters or numbers.');
  }
  if (input.password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  // Verify username / contact alias availability before creating Auth user
  const [usernameSnap, contactSnap] = await Promise.all([
    getDoc(doc(db, 'authLookup', `u_${usernameKey}`)),
    getDoc(doc(db, 'authLookup', `c_${contactKey}`)),
  ]);

  if (usernameSnap.exists()) {
    throw new Error('That username is already taken. Please choose another.');
  }
  if (contactSnap.exists()) {
    throw new Error('An account with that phone number or email already exists.');
  }

  const authEmail = isEmailAddress(trimmedContact)
    ? trimmedContact.toLowerCase()
    : `${usernameKey}@users.radinno.local`;

  const credential = await createUserWithEmailAndPassword(auth, authEmail, input.password);
  await updateProfile(credential.user, { displayName: trimmedName });

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', credential.user.uid), {
    name: trimmedName,
    username: usernameKey,
    contact: trimmedContact,
    email: authEmail,
    companyId: COMPANY_ID,
    role: 'user',
    status: 'active',
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'authLookup', `u_${usernameKey}`), {
    uid: credential.user.uid,
    authEmail,
  });
  batch.set(doc(db, 'authLookup', `c_${contactKey}`), {
    uid: credential.user.uid,
    authEmail,
  });
  await batch.commit();
}

export async function signInWithIdentifier(identifier: string, password: string): Promise<void> {
  const trimmed = identifier.trim();
  if (!trimmed || !password) {
    throw new Error('Please enter your username/phone/email and password.');
  }

  const usernameKey = normalizeUsername(trimmed);
  const contactKey = normalizeContactKey(trimmed);

  let resolvedAuthEmail: string | null = null;

  if (isEmailAddress(trimmed)) {
    const contactSnap = await getDoc(doc(db, 'authLookup', `c_${contactKey}`));
    if (contactSnap.exists() && typeof contactSnap.data().authEmail === 'string') {
      resolvedAuthEmail = contactSnap.data().authEmail;
    } else {
      resolvedAuthEmail = trimmed.toLowerCase();
    }
  } else {
    const [usernameSnap, contactSnap] = await Promise.all([
      usernameKey ? getDoc(doc(db, 'authLookup', `u_${usernameKey}`)) : Promise.resolve(null),
      contactKey ? getDoc(doc(db, 'authLookup', `c_${contactKey}`)) : Promise.resolve(null),
    ]);

    if (usernameSnap?.exists() && typeof usernameSnap.data().authEmail === 'string') {
      resolvedAuthEmail = usernameSnap.data().authEmail;
    } else if (contactSnap?.exists() && typeof contactSnap.data().authEmail === 'string') {
      resolvedAuthEmail = contactSnap.data().authEmail;
    }
  }

  if (!resolvedAuthEmail) {
    throw new Error('Invalid username, phone/email, or password.');
  }

  await signInWithEmailAndPassword(auth, resolvedAuthEmail, password);
}
