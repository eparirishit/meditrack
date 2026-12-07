'use client';

import { useEffect } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Button } from '@astryxdesign/core/Button';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Center minHeight="100dvh" padding={6}>
      <EmptyState
        title="Something went wrong"
        description="An unexpected error interrupted loading this view."
        icon={<AlertCircle className="w-8 h-8 text-error" />}
        actions={
          <Button
            variant="primary"
            label="Try Again"
            icon={<RefreshCw className="w-4 h-4" />}
            onClick={() => reset()}
          />
        }
      />
    </Center>
  );
}
