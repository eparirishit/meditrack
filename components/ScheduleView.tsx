'use client';

import React, { useMemo, useSyncExternalStore } from 'react';
import { Calendar, Check, ChevronRight, Clock, Pill } from 'lucide-react';
import { format } from 'date-fns';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { Section } from '@astryxdesign/core/Section';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { List, ListItem } from '@astryxdesign/core/List';
import { Button } from '@astryxdesign/core/Button';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import {
  formatExpiryDate,
  formatRelativeExpiry,
  getDaysRemaining,
  getExpiryStatus,
  getStatusDotVariant,
  getStatusLabel,
  type Medicine,
} from '@/lib/medicine-utils';

interface ScheduleViewProps {
  medicines: Medicine[];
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
  onSelectMedicine,
}: ScheduleViewProps) {
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const storageKey = `meditrack-taken-${todayKey}`;

  const takenRaw = useSyncExternalStore(
    subscribeToTakenStorage,
    () => {
      try {
        return window.localStorage.getItem(storageKey) ?? '{}';
      } catch {
        return '{}';
      }
    },
    () => '{}'
  );

  const takenMap = useMemo(() => {
    try {
      return JSON.parse(takenRaw) as Record<string, boolean>;
    } catch {
      return {};
    }
  }, [takenRaw]);

  const toggleDoseTaken = (doseKey: string) => {
    const next = { ...takenMap, [doseKey]: !takenMap[doseKey] };
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(new Event(TAKEN_CHANGE_EVENT));
    } catch {
      // ignore storage errors
    }
  };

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

  const expiryQueue = useMemo(() => {
    return medicines
      .filter((med) => {
        const status = getExpiryStatus(
          med.expiry,
          med.reminderDaysBeforeExpiry ?? 30
        );
        return status === 'expired' || status === 'soon';
      })
      .sort((a, b) => {
        const da = getDaysRemaining(a.expiry) ?? 9999;
        const db = getDaysRemaining(b.expiry) ?? 9999;
        return da - db;
      });
  }, [medicines]);

  return (
    <VStack gap={6}>
      <Section variant="section" padding={0}>
        <VStack gap={3}>
          <HStack justify="between" align="center" wrap="wrap" gap={2}>
            <VStack gap={0.5}>
              <Heading level={3}>Today&apos;s Dosage Schedule</Heading>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {format(new Date(), 'EEEE, MMM d, yyyy')}
              </Text>
            </VStack>
            {dailyDoses.length > 0 && (
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {dailyDoses.filter((d) => takenMap[d.doseKey]).length} of{' '}
                {dailyDoses.length} completed
              </Text>
            )}
          </HStack>

          {dailyDoses.length === 0 ? (
            <Section variant="muted" padding={5}>
              <EmptyState
                isCompact
                title="No daily dosage times set"
                description="Select any medicine in your cabinet and open its Schedule tab to set daily reminder times."
                icon={<Clock className="w-6 h-6 text-secondary" />}
              />
            </Section>
          ) : (
            <List density="balanced" hasDividers>
              {dailyDoses.map((item) => {
                const isTaken = Boolean(takenMap[item.doseKey]);
                return (
                  <ListItem
                    key={item.doseKey}
                    itemKey={item.doseKey}
                    label={
                      <HStack gap={2} align="center" wrap="wrap">
                        <Text
                          weight="semibold"
                          hasTabularNumbers
                          hasStrikethrough={isTaken}
                        >
                          {item.time}
                        </Text>
                        <Text color="secondary">·</Text>
                        <Text
                          weight="medium"
                          hasStrikethrough={isTaken}
                          color={isTaken ? 'secondary' : 'primary'}
                        >
                          {item.medicine.name}
                        </Text>
                      </HStack>
                    }
                    description={
                      item.medicine.purpose || 'Scheduled daily dose'
                    }
                    startContent={
                      <Pill
                        className={`w-4 h-4 ${
                          isTaken ? 'text-secondary' : 'text-accent'
                        }`}
                      />
                    }
                    endContent={
                      <HStack gap={1.5} align="center">
                        <Button
                          size="sm"
                          variant={isTaken ? 'secondary' : 'primary'}
                          label={isTaken ? 'Taken' : 'Mark Taken'}
                          icon={
                            isTaken ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : undefined
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleDoseTaken(item.doseKey);
                          }}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          label="Open"
                          onClick={() => onSelectMedicine(item.medicine)}
                        />
                      </HStack>
                    }
                  />
                );
              })}
            </List>
          )}
        </VStack>
      </Section>

      <Section variant="section" padding={0}>
        <VStack gap={3}>
          <VStack gap={0.5}>
            <Heading level={3}>Upcoming Expiry Attention</Heading>
            <Text type="supporting" color="secondary">
              Medicines expired or inside their alert window.
            </Text>
          </VStack>

          {expiryQueue.length === 0 ? (
            <Section variant="muted" padding={5}>
              <EmptyState
                isCompact
                title="No urgent expirations"
                description="All tracked medicines are well within their safe shelf-life window."
                icon={<Calendar className="w-6 h-6 text-secondary" />}
              />
            </Section>
          ) : (
            <List density="balanced" hasDividers>
              {expiryQueue.map((med) => {
                const status = getExpiryStatus(
                  med.expiry,
                  med.reminderDaysBeforeExpiry ?? 30
                );
                return (
                  <ListItem
                    key={med.id}
                    itemKey={med.id}
                    label={med.name}
                    description={
                      <HStack gap={1.5} align="center" wrap="wrap">
                        <StatusDot
                          variant={getStatusDotVariant(status)}
                          label={getStatusLabel(status)}
                        />
                        <Text type="supporting" color="secondary">
                          {getStatusLabel(status)}
                        </Text>
                        <Text type="supporting" color="secondary">
                          ·
                        </Text>
                        <Text
                          type="supporting"
                          color="secondary"
                          hasTabularNumbers
                        >
                          {formatRelativeExpiry(med.expiry)}
                        </Text>
                      </HStack>
                    }
                    endContent={
                      <HStack gap={2} align="center">
                        <Text
                          type="supporting"
                          color="secondary"
                          hasTabularNumbers
                        >
                          {formatExpiryDate(med.expiry)}
                        </Text>
                        <ChevronRight className="w-4 h-4 text-secondary" />
                      </HStack>
                    }
                    onClick={() => onSelectMedicine(med)}
                  />
                );
              })}
            </List>
          )}
        </VStack>
      </Section>
    </VStack>
  );
}
