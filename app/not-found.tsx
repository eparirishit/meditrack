'use client';

import { FileQuestion, Home } from 'lucide-react';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Button } from '@astryxdesign/core/Button';

export default function NotFound() {
  return (
    <Center minHeight="100dvh" padding={6}>
      <EmptyState
        title="Page not found"
        description="The page you requested is not in your medicine cabinet."
        icon={<FileQuestion className="w-8 h-8 text-secondary" />}
        actions={
          <Button
            variant="primary"
            label="Back to Cabinet"
            href="/"
            icon={<Home className="w-4 h-4" />}
          />
        }
      />
    </Center>
  );
}
