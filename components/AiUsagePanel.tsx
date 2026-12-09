'use client';

import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { AI_USAGE_CHANGED, getAiUsage } from '@/lib/medicine-ai';
import type { AiUsage } from '@/app/api/ai/allowance';

function formatReset(timestamp: string, timeZone?: string) {
  return new Date(timestamp).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short', timeZone,
  });
}

export default function AiUsagePanel({ userId }: { userId: string }) {
  const [usage, setUsage] = useState<AiUsage | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let request: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = async () => {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const next = await getAiUsage(userId, controller.signal);
        if (controller.signal.aborted) return;
        setUsage(next);
        setLoadError(false);
        clearTimeout(timer);
        timer = setTimeout(refresh, Math.max(1000, Date.parse(next.resetsAt) - Date.now() + 1000));
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      }
    };

    void refresh();
    window.addEventListener(AI_USAGE_CHANGED, refresh);
    window.addEventListener('focus', refresh);
    return () => {
      request?.abort();
      clearTimeout(timer);
      window.removeEventListener(AI_USAGE_CHANGED, refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [userId, attempt]);

  const earlier = usage ? usage.used - Object.values(usage.byFeature).reduce((total, count) => total + count, 0) : 0;
  const limitNotice = usage?.sharedResetsAt ? 'Shared limit reached' : usage && usage.used >= usage.limit ? 'Daily limit reached' : null;

  return (
    <VStack as="section" paddingInline={3} className="shrink-0 rounded-lg bg-muted">
      {!usage || loadError ? (
        <HStack align="center" justify="between" gap={2} wrap="wrap" className="min-h-11">
          <Text type="label" weight="semibold">AI Usage</Text>
          {loadError ? (
            <HStack gap={2} align="center" wrap="wrap">
              <Text type="supporting" role="status">Usage unavailable</Text>
              <Button size="sm" variant="secondary" label="Retry" onClick={() => {
                setLoadError(false);
                setAttempt((value) => value + 1);
              }} />
            </HStack>
          ) : <Text type="supporting" color="secondary" role="status">Loading…</Text>}
        </HStack>
      ) : (
        <Collapsible
          defaultIsOpen={false}
          trigger={
            <HStack as="span" align="center" justify="between" gap={2} width="100%" className="min-h-11">
              <VStack as="span" align="start">
                <Text type="label" weight="semibold">AI Usage</Text>
                {limitNotice && <Text type="supporting" color="secondary">{limitNotice}</Text>}
              </VStack>
              <Text type="supporting" color="secondary" hasTabularNumbers textWrap="nowrap">
                {usage.used} of {usage.limit} used today
              </Text>
            </HStack>
          }
        >
          <VStack gap={1} paddingBlockEnd={3}>
            <HStack gap={3} wrap="wrap">
              <Text type="supporting" hasTabularNumbers>{usage.byFeature.scans} {usage.byFeature.scans === 1 ? 'scan' : 'scans'}</Text>
              <Text type="supporting" hasTabularNumbers>{usage.byFeature.reports} {usage.byFeature.reports === 1 ? 'report' : 'reports'}</Text>
              <Text type="supporting" hasTabularNumbers>{usage.byFeature.questions} {usage.byFeature.questions === 1 ? 'question' : 'questions'}</Text>
              {earlier > 0 && <Text type="supporting" hasTabularNumbers>{earlier} {earlier === 1 ? 'earlier request' : 'earlier requests'}</Text>}
            </HStack>
            <Text type="supporting" color="secondary">
              Daily allowance resets {formatReset(usage.resetsAt, usage.timeZone)}.
            </Text>
            {usage.sharedResetsAt && (
              <Text type="supporting" color="secondary">Shared limit resets {formatReset(usage.sharedResetsAt)}.</Text>
            )}
          </VStack>
        </Collapsible>
      )}
    </VStack>
  );
}
