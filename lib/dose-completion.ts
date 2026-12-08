type DoseStorage = Pick<Storage, 'getItem' | 'setItem'>;

function doseStorageKey(userId: string, doseKey: string) {
  return `meditrack-dose:${encodeURIComponent(userId)}:${doseKey}`;
}

export function readTakenDoses(
  storage: Pick<DoseStorage, 'getItem'>,
  userId: string,
  day: string,
  doseKeys: string[]
): string[] {
  let legacy: Record<string, unknown> | null = null;
  try {
    legacy = JSON.parse(storage.getItem(`meditrack-taken-${day}`) ?? 'null');
  } catch {
    // A malformed legacy entry has no usable completion history.
  }

  return doseKeys.filter((doseKey) => {
    const value = storage.getItem(doseStorageKey(userId, doseKey));
    if (value === `${day}:1`) return true;
    if (value === `${day}:0`) return false;
    return legacy?.[doseKey] === true;
  });
}

export function toggleTakenDose(storage: DoseStorage, userId: string, day: string, doseKey: string) {
  const isTaken = readTakenDoses(storage, userId, day, [doseKey]).length > 0;
  storage.setItem(doseStorageKey(userId, doseKey), `${day}:${isTaken ? 0 : 1}`);
}
