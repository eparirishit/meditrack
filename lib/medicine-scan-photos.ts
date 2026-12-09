import { Bytes, doc, getDocFromServer } from 'firebase/firestore';
import { db } from './firebase';
import { SCAN_PHOTO_PREFIX } from './scan-photo';

export function medicineScanPhotoRef(userId: string, medicineId: string) {
  return doc(db, 'users', userId, 'medicineScanPhotos', medicineId);
}

export async function getMedicineScanPhoto(userId: string, medicineId: string): Promise<string> {
  const photo = await getDocFromServer(medicineScanPhotoRef(userId, medicineId));
  const jpeg = photo.get('jpeg');
  if (!(jpeg instanceof Bytes)) throw new Error('This scan photo is unavailable.');
  return SCAN_PHOTO_PREFIX + jpeg.toBase64();
}
