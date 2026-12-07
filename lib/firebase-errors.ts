import { FirebaseError } from 'firebase/app';

export function firestoreFailure(
  error: unknown,
  operation: 'load' | 'save' | 'update' | 'remove'
): Error {
  console.error('Firestore operation failed', operation, error instanceof FirebaseError ? error.code : 'unknown');
  const target = operation === 'load' ? 'your cabinet' : 'the medicine';
  return new Error(`Could not ${operation} ${target}. Please try again.`);
}
