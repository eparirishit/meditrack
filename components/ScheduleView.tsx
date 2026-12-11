'use client';

import React, { useId, useMemo, useState, useSyncExternalStore } from 'react';
import { Calendar, Check, ChevronRight, Circle, Clock, Pill } from 'lucide-react';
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
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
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
  isMobile: boolean;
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
  isMobile,
  onSelectMedicine,
}: ScheduleViewProps) {
  const scheduleHeadingId = useId();
  const expiryHeadingId = useId();
  const todayKey = getLocalDay(today);
  const [activeSection, setActiveSection] = useState('doses');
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

  const emptyDoses = (
    <EmptyState
      isCompact
      title="No daily dosage times set"
      description={isMobile
        ? 'Select a medicine in your cabinet and open its Schedule tab to set a reminder.'
        : 'Select any medicine in your cabinet and open its Schedule tab to set daily reminder times.'}
      icon={<Clock aria-hidden="true" className="size-6 text-secondary" />}
    />
  );
  const emptyAlerts = (
    <EmptyState
      isCompact
      title="No urgent expirations"
      description="No medicines need expiry attention today."
      icon={<Calendar aria-hidden="true" className="size-6 text-secondary" />}
    />
  );

  return (
    <VStack gap={isMobile ? 3 : 6}>
      {isMobile && (
        <VStack className="[&_[role=radio]]:min-h-11">
          <SegmentedControl label="Schedule and alerts sections" value={activeSection} onChange={setActiveSection} layout="fill">
            <SegmentedControlItem value="doses" label="Doses" />
            <SegmentedControlItem value="alerts" label={`Alerts (${expiryQueue.length})`} />
          </SegmentedControl>
        </VStack>
      )}

      <VStack as="section" aria-labelledby={scheduleHeadingId} gap={isMobile ? 0 : 3} className={isMobile && activeSection !== 'doses' ? 'hidden' : 'min-w-0'}>
        {isMobile ? (
          <VStack gap={2} padding={3} className="rounded-t-lg border-b border-border bg-muted">
            <HStack justify="between" align="center" wrap="wrap" gap={1}>
              <Heading id={scheduleHeadingId} level={3}>Today&apos;s doses</Heading>
              {dailyDoses.length > 0 && (
                <Text type="supporting" color="secondary" role="status" hasTabularNumbers>
                  {takenDoses.size} of {dailyDoses.length} taken
                </Text>
              )}
            </HStack>
            <HStack gap={3} align="center" wrap="wrap">
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {format(today, 'EEEE, MMM d, yyyy')}
              </Text>
              {dailyDoses.length > 0 && (
                <VStack className="min-w-16 flex-1">
                  <ProgressBar
                    label="Today's doses taken"
                    isLabelHidden
                    value={takenDoses.size}
                    max={dailyDoses.length}
                  />
                </VStack>
              )}
            </HStack>
          </VStack>
        ) : (
          <HStack justify="between" align="center" wrap="wrap" gap={2}>
            <VStack gap={0.5}>
              <Heading id={scheduleHeadingId} level={3}>Today&apos;s Dosage Schedule</Heading>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {format(today, 'EEEE, MMM d, yyyy')}
              </Text>
            </VStack>
            {dailyDoses.length > 0 && (
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {takenDoses.size} of {dailyDoses.length} completed
              </Text>
            )}
          </HStack>
        )}

        {doseSaveError && <Banner status="error" role="alert" title="Could not save dose completion in this browser." />}
        {dailyDoses.length === 0 ? (
          isMobile ? <VStack padding={4}>{emptyDoses}</VStack> : <Card variant="muted" padding={5}>{emptyDoses}</Card>
        ) : (
          <List aria-labelledby={scheduleHeadingId} density={isMobile ? 'compact' : 'balanced'} edge={isMobile ? 'padded' : 'flush'} hasDividers>
            {dailyDoses.map(({ doseKey, time, medicine }) => {
              const isTaken = takenDoses.has(doseKey);
              return isMobile ? (
                <ListItem
                  key={doseKey}
                  itemKey={doseKey}
                  label={(
                    <HStack as="span" gap={0} align="start" className="flex-col">
                      <Text type="supporting" color="secondary" hasTabularNumbers className="shrink-0">{time}</Text>
                      <Text weight="semibold" hasStrikethrough={isTaken} className="min-w-0 wrap-anywhere">
                        {medicine.name}
                      </Text>
                    </HStack>
                  )}
                  endContent={(
                    <HStack as="span" gap={1} align="center">
                      <Button
                        size="sm"
                        variant={isTaken ? 'secondary' : 'ghost'}
                        label={`Taken: ${medicine.name}, ${time}`}
                        aria-pressed={isTaken}
                        className="min-h-11"
                        icon={isTaken ? <Check aria-hidden="true" className="size-4" /> : <Circle aria-hidden="true" className="size-4" />}
                        onClick={() => toggleDoseTaken(doseKey)}
                      >
                        Taken
                      </Button>
                      <ChevronRight aria-hidden="true" className="size-4 text-secondary" />
                    </HStack>
                  )}
                  onClick={() => onSelectMedicine(medicine)}
                />
              ) : (
                <ListItem
                  key={doseKey}
                  itemKey={doseKey}
                  align="first-line"
                  startContent={<Pill aria-hidden="true" className={`size-4 ${isTaken ? 'text-secondary' : 'text-accent'}`} />}
                  label={(
                    <HStack as="span" gap={2} align="center" justify="between">
                      <VStack as="span" gap={0.5} className="min-w-0">
                        <HStack as="span" gap={2} wrap="wrap" className="items-baseline">
                          <Text weight="semibold" hasTabularNumbers hasStrikethrough={isTaken}>{time}</Text>
                          <Text weight="medium" hasStrikethrough={isTaken} className="min-w-0 wrap-anywhere">{medicine.name}</Text>
                        </HStack>
                        <Text type="supporting" color="secondary" className="wrap-anywhere">
                          {medicine.purpose || 'Scheduled daily dose'}
                        </Text>
                      </VStack>
                      <HStack as="span" gap={1.5} align="center" wrap="wrap" className="shrink-0">
                        <Button
                          size="sm"
                          variant={isTaken ? 'secondary' : 'primary'}
                          label={isTaken ? 'Taken' : 'Mark Taken'}
                          aria-pressed={isTaken}
                          icon={isTaken ? <Check aria-hidden="true" className="size-3.5" /> : undefined}
                          onClick={() => toggleDoseTaken(doseKey)}
                        />
                        <Button size="sm" variant="ghost" label="Open" onClick={() => onSelectMedicine(medicine)} />
                      </HStack>
                    </HStack>
                  )}
                />
              );
            })}
          </List>
        )}
      </VStack>

      <VStack as="section" aria-labelledby={expiryHeadingId} gap={isMobile ? 0 : 3} className={isMobile && activeSection !== 'alerts' ? 'hidden' : 'min-w-0'}>
        <VStack gap={isMobile ? 2 : 0.5} padding={isMobile ? 3 : undefined} className={isMobile ? 'rounded-t-lg border-b border-border bg-muted' : undefined}>
          {isMobile ? (
            <HStack justify="between" align="center" wrap="wrap" gap={1}>
              <Heading id={expiryHeadingId} level={3}>Expiry alerts</Heading>
              {expiryQueue.length > 0 && (
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {expiryQueue.length} to review
                </Text>
              )}
            </HStack>
          ) : (
            <Heading id={expiryHeadingId} level={3}>Upcoming Expiry Attention</Heading>
          )}
          <Text type="supporting" color="secondary">Expired, expiring soon, or missing a valid expiry date.</Text>
        </VStack>

        {expiryQueue.length === 0 ? (
          isMobile ? <VStack padding={4}>{emptyAlerts}</VStack> : <Card variant="muted" padding={5}>{emptyAlerts}</Card>
        ) : (
          <List aria-labelledby={expiryHeadingId} density={isMobile ? 'compact' : 'balanced'} edge={isMobile ? 'padded' : 'flush'} hasDividers>
            {expiryQueue.map(({ med, expiry, quantity, status }) => {
              const key = `${med.id}:${expiry}`;
              const statusLabel = getStatusLabel(status);
              const expiryDate = status === 'unknown' ? '' : formatExpiryDate(expiry);
              const relativeExpiry = expiryDate ? formatRelativeExpiry(expiry, today) : '';
              const statusText = status === 'expired' ? relativeExpiry : statusLabel;
              const dateText = status === 'soon' ? `${expiryDate} · ${relativeExpiry}` : expiryDate;
              return (
                <ListItem
                  key={key}
                  itemKey={key}
                  label={<Text weight={isMobile ? 'semibold' : 'medium'} className="wrap-anywhere">{med.name}</Text>}
                  description={(
                    <HStack as="span" gap={1.5} align="center" wrap={isMobile ? 'nowrap' : 'wrap'}>
                      <StatusDot variant={getStatusDotVariant(status)} label={statusLabel} aria-hidden="true" />
                      {isMobile ? (
                        <Text type="supporting" color="secondary" hasTabularNumbers className="min-w-0 wrap-anywhere">
                          {statusText}{dateText && ` · ${dateText}`}{quantity && ` · ${quantity}`}
                        </Text>
                      ) : (
                        <>
                          <Text type="supporting" color="secondary">{statusText}</Text>
                          {dateText && <Text type="supporting" color="secondary" hasTabularNumbers>{dateText}</Text>}
                          {quantity && <Text type="supporting" hasTabularNumbers>{quantity}</Text>}
                        </>
                      )}
                    </HStack>
                  )}
                  endContent={<ChevronRight aria-hidden="true" className="size-4 text-secondary" />}
                  className={isMobile ? 'min-h-11' : undefined}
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
