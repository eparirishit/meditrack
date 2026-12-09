'use client';

import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Text } from '@astryxdesign/core/Text';
import { getMedicineScanPhoto } from '@/lib/medicine-scan-photos';

export default function MedicineScanPhoto({ medicineId, userId }: { medicineId: string; userId: string }) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function loadPhoto() {
    if (photo || isLoading) return;
    setIsLoading(true);
    setFailed(false);
    try {
      setPhoto(await getMedicineScanPhoto(userId, medicineId));
    } catch {
      setFailed(true);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Collapsible defaultIsOpen={false} trigger="Scan photo" onOpenChange={(open) => {
      if (open) void loadPhoto();
    }}>
      {isLoading && <Text type="supporting" role="status">Loading scan photo…</Text>}
      {failed && <Banner status="error" title="Could not load the scan photo." endContent={
        <Button label="Retry" size="sm" variant="secondary" onClick={loadPhoto} />
      } />}
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- The authenticated image is a local data URL.
        <img src={photo} alt="Saved medicine packaging scan" decoding="async" className="h-auto w-full rounded-lg" />
      )}
    </Collapsible>
  );
}
