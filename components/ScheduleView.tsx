'use client';

import React, { useId, useMemo, useState, useSyncExternalStore } from 'react';
import { Calendar, Check, ChevronRight, Clock, Pill } from 'lucide-react';
import { format } from 'date-fns';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { List, ListItem } from '@astryxdesign/core/List';
import { Button } from '@astryxdesign/core/Button';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Banner } from '@astryxdesign/core/Banner';
import { readTakenDoses, toggleTakenDose } from '@/lib/dose-completion';
import {
  formatExpiryDate,
  formatRelativeExpiry,
  getDaysRemaining,
  getExpiryStatus,
  getLocalDay,
  getMedicineExpiryEntries,
  getStatusDotVariant,
  getStatusLabel,
  type Medicine,
} from '@/lib/medicine-utils';

interface ScheduleViewProps {
  medicines: Medicine[];
  today: Date;
  userId: string;
  onSelectMedicine: (medicine: Medicine) => void;
}

const TAKEN_CHANGE_EVENT = 'meditrack-taken-change';

function subscribeToTakenStorage(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener(TAKEN_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(TAKEN_CHANGE_EVENT, callback);
  };
}

export default function ScheduleView({
  medicines,
  today,
  userId,
  onSelectMedicine,
}: ScheduleViewProps) {
  const scheduleHeadingId = useId();
  const expiryHeadingId = useId();
  const todayKey = getLocalDay(today);
  const [doseSaveError, setDoseSaveError] = useState(false);

  const dailyDoses = useMemo(() => {
    const items: Array<{
      doseKey: string;
      time: string;
      medicine: Medicine;
    }> = [];

    medicines.forEach((med) => {
      (med.dosageSchedule ?? []).forEach((time) => {
        items.push({
          doseKey: `${med.id}::${time}`,
          time,
          medicine: med,
        });
      });
    });

    return items.sort((a, b) => a.time.localeCompare(b.time));
  }, [medicines]);

  const doseKeys = useMemo(() => dailyDoses.map(({ doseKey }) => doseKey), [dailyDoses]);
  const takenRaw = useSyncExternalStore(
    subscribeToTakenStorage,
    () => {
      try {
        return JSON.stringify(readTakenDoses(window.localStorage, userId, todayKey, doseKeys));
      } catch {
        return '[]';
      }
    },
    () => '[]'
  );
  const takenDoses = useMemo(() => new Set<string>(JSON.parse(takenRaw)), [takenRaw]);

  const toggleDoseTaken = (doseKey: string) => {
    try {
      const currentDay = getLocalDay();
      if (currentDay === todayKey) {
        toggleTakenDose(window.localStorage, userId, currentDay, doseKey);
        setDoseSaveError(false);
      }
      window.dispatchEvent(new Event(TAKEN_CHANGE_EVENT));
    } catch {
      setDoseSaveError(true);
    }
  };

  const expiryQueue = useMemo(() => {
    return medicines
      .flatMap((med) => getMedicineExpiryEntries(med).map(({ expiry, quantity }) => ({
        med, expiry, quantity, status: getExpiryStatus(expiry, med.reminderDaysBeforeExpiry, today),
      })))
      .filter(({ status }) => status !== 'good')
      .sort((a, b) => {
        const da = getDaysRemaining(a.expiry, today) ?? Infinity;
        const db = getDaysRemaining(b.expiry, today) ?? Infinity;
        return da === db ? 0 : da - db;
      });
  }, [medicines, today]);

  return (
    <VStack gap={6}>
      <VStack as="section" aria-labelledby={scheduleHeadingId} gap={3}>
        <HStack justify="between" align="center" wrap="wrap" gap={2} className="max-sm:flex-col max-sm:items-start">
          <VStack gap={0.5}>
            <Heading id={scheduleHeadingId} level={3}>Today&apos;s Dosage Schedule</Heading>
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {format(today, 'EEEE, MMM d, yyyy')}
            </Text>
          </VStack>
          {dailyDoses.length > 0 && (
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {takenDoses.size} of{' '}
              {dailyDoses.length} completed
            </Text>
          )}
        </HStack>

        {doseSaveError && <Banner status="error" title="Could not save dose completion in this browser." />}
        {dailyDoses.length === 0 ? (
          <Card variant="muted" padding={5}>
            <EmptyState
              isCompact
              title="No daily dosage times set"
              description="Select any medicine in your cabinet and open its Schedule tab to set daily reminder times."
              icon={<Clock className="w-6 h-6 text-secondary" />}
            />
          </Card>
        ) : (
          <List aria-labelledby={scheduleHeadingId} edge="flush" hasDividers>
            {dailyDoses.map((item) => {
              const isTaken = takenDoses.has(item.doseKey);
              return (
                <ListItem
                  key={item.doseKey}
                  itemKey={item.doseKey}
                  align="first-line"
                  startContent={
                    <Pill
                      aria-hidden="true"
                      className={`size-4 ${isTaken ? 'text-secondary' : 'text-accent'}`}
                    />
                  }
                  label={
                    <HStack as="span" gap={2} align="center" justify="between" className="max-sm:flex-col max-sm:items-start">
                      <VStack as="span" gap={0.5} className="min-w-0">
                        <HStack as="span" gap={2} wrap="wrap" className="items-baseline">
                          <Text weight="semibold" hasTabularNumbers hasStrikethrough={isTaken}>
                            {item.time}
                          </Text>
                          <Text weight="medium" hasStrikethrough={isTaken} className="min-w-0 wrap-anywhere">
                            {item.medicine.name}
                          </Text>
                        </HStack>
                        <Text type="supporting" color="secondary" className="wrap-anywhere">
                          {item.medicine.purpose || 'Scheduled daily dose'}
                        </Text>
                      </VStack>
                      <HStack as="span" gap={1.5} align="center" wrap="wrap" className="sm:shrink-0">
                        <Button
                          size="sm"
                          variant={isTaken ? 'secondary' : 'primary'}
                          label={isTaken ? 'Taken' : 'Mark Taken'}
                          aria-pressed={isTaken}
                          className="max-sm:min-h-11"
                          icon={isTaken ? <Check aria-hidden="true" className="size-3.5" /> : undefined}
                          onClick={() => toggleDoseTaken(item.doseKey)}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          label="Open"
                          className="max-sm:min-h-11"
                          onClick={() => onSelectMedicine(item.medicine)}
                        />
                      </HStack>
                    </HStack>
                  }
                />
              );
            })}
          </List>
        )}
      </VStack>

      <VStack as="section" aria-labelledby={expiryHeadingId} gap={3}>
        <VStack gap={0.5}>
          <Heading id={expiryHeadingId} level={3}>Upcoming Expiry Attention</Heading>
          <Text type="supporting" color="secondary">
            Expired, expiring soon, or missing a valid expiry date.
          </Text>
        </VStack>

        {expiryQueue.length === 0 ? (
          <Card variant="muted" padding={5}>
            <EmptyState
              isCompact
              title="No urgent expirations"
              description="No medicines need expiry attention today."
              icon={<Calendar className="w-6 h-6 text-secondary" />}
            />
          </Card>
        ) : (
          <List aria-labelledby={expiryHeadingId} edge="flush" hasDividers>
            {expiryQueue.map(({ med, expiry, quantity, status }) => {
              const key = `${med.id}:${expiry}`;
              const statusLabel = getStatusLabel(status);
              return (
                <ListItem
                  key={key}
                  itemKey={key}
                  label={<Text weight="medium" className="wrap-anywhere">{med.name}</Text>}
                  description={
                    <HStack as="span" gap={1.5} align="center" wrap="wrap">
                      <StatusDot
                        variant={getStatusDotVariant(status)}
                        label={statusLabel}
                        aria-hidden="true"
                      />
                      <Text type="supporting" color="secondary">
                        {status === 'expired' ? formatRelativeExpiry(expiry, today) : statusLabel}
                      </Text>
                      {status !== 'unknown' && (
                        <Text type="supporting" color="secondary" hasTabularNumbers>
                          {formatExpiryDate(expiry)}
                          {status === 'soon' && ` · ${formatRelativeExpiry(expiry, today)}`}
                        </Text>
                      )}
                      {quantity && <Text type="supporting" hasTabularNumbers>{quantity}</Text>}
                    </HStack>
                  }
                  endContent={<ChevronRight aria-hidden="true" className="size-4 text-secondary" />}
                  onClick={() => onSelectMedicine(med)}
                />
              );
            })}
          </List>
        )}
      </VStack>
    </VStack>
  );
}
