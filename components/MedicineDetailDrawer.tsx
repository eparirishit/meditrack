'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Bell,
  Calendar,
  Clock,
  Edit3,
  FileText,
  FlaskConical,
  Package,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Divider } from '@astryxdesign/core/Divider';
import { List, ListItem } from '@astryxdesign/core/List';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Banner } from '@astryxdesign/core/Banner';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { useIsMobile } from '@/hooks/use-mobile';
import MedicineScanPhoto from './MedicineScanPhoto';
import {
  formatExpiryDate,
  formatRelativeExpiry,
  getExpiryStatus,
  getMedicineExpiryEntries,
  getStatusDotVariant,
  getStatusLabel,
  LEGACY_EXPIRY_REMINDER_DAYS,
  type Medicine,
} from '@/lib/medicine-utils';

interface MedicineDetailDrawerProps {
  medicine: Medicine | null;
  today: Date;
  isOpen: boolean;
  isAiLoading: boolean;
  isSaving: boolean;
  aiError: string | null;
  detailError: string | null;
  onOpenChange: (isOpen: boolean) => void;
  onEdit: (medicine: Medicine) => void;
  onDelete: (id: string) => Promise<void>;
  onChangeReminder: (id: string, days: number) => Promise<void>;
  onChangeDose: (id: string, time: string, action: 'add' | 'remove') => Promise<void>;
  onGenerateAiReport: (medicine: Medicine) => Promise<void>;
}

const PRESET_TIMES = ['08:00', '13:00', '20:00'] as const;
const REMINDER_DAYS = ['3', '7', '14', '30'] as const;

export default function MedicineDetailDrawer({
  medicine,
  today,
  isOpen,
  isAiLoading,
  isSaving,
  aiError,
  detailError,
  onOpenChange,
  onEdit,
  onDelete,
  onChangeReminder,
  onChangeDose,
  onGenerateAiReport,
}: MedicineDetailDrawerProps) {
  const isMobile = useIsMobile();
  const [activeTab, setActiveTab] = useState<'overview' | 'schedule' | 'report'>(
    'overview'
  );
  const [newTime, setNewTime] = useState('08:00');
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const currentMed = medicine;
  if (!currentMed) return null;

  const status = getExpiryStatus(
    currentMed.expiry,
    currentMed.reminderDaysBeforeExpiry,
    today
  );
  const expiryEntries = getMedicineExpiryEntries(currentMed);
  const hasBatches = Array.isArray(currentMed.expiryBatches) && currentMed.expiryBatches.length > 0;
  const schedule = [...(currentMed.dosageSchedule ?? [])].sort();
  const reminderDays = currentMed.reminderDaysBeforeExpiry ?? LEGACY_EXPIRY_REMINDER_DAYS;
  const reportSkeleton = (
    <>
      <Text role="status" className="sr-only">Generating safety report</Text>
      <VStack gap={2} aria-busy="true">
        <Skeleton width="55%" height="var(--spacing-5)" />
        <Skeleton height="var(--spacing-3)" index={1} />
        <Skeleton width="85%" height="var(--spacing-3)" index={2} />
        <Skeleton width="65%" height="var(--spacing-3)" index={3} />
      </VStack>
    </>
  );

  const handleAddTime = async (timeToAdd: string) => {
    const normalized = timeToAdd.trim();
    if (!normalized || schedule.includes(normalized)) return;
    await onChangeDose(currentMed.id, normalized, 'add');
  };

  const handleRemoveTime = async (timeToRemove: string) => {
    await onChangeDose(currentMed.id, timeToRemove, 'remove');
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await onDelete(currentMed.id);
      setIsDeleteConfirmOpen(false);
      onOpenChange(false);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Could not remove the medicine.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        side="end"
        width={480}
        experimental={{ isFullWidthOnMobile: true }}
        label={currentMed.name}
        purpose="info"
      >
        <DrawerHeader
          title={currentMed.name}
          subtitle={currentMed.purpose || 'General medication'}
          className="wrap-anywhere max-sm:[&_h2]:text-xl max-sm:[&_button]:min-h-11 max-sm:[&_button]:min-w-11"
          onOpenChange={onOpenChange}
          endContent={
            <IconButton
              label="Edit medicine"
              variant="ghost"
              size="sm"
              className="max-sm:hidden"
              icon={<Edit3 className="w-4 h-4" />}
              onClick={() => onEdit(currentMed)}
            />
          }
          hasDivider
        />

        <VStack gap={4} paddingBlockStart={3}>
          {detailError && <Banner status="error" title={detailError} />}
          <HStack justify="between" align="center" wrap="wrap" gap={2}>
            <HStack gap={2} align="center">
              <StatusDot
                variant={getStatusDotVariant(status)}
                label={getStatusLabel(status)}
              />
                <Text weight="semibold">{expiryEntries.length > 1 && 'Earliest expiry · '}{getStatusLabel(status)}</Text>
              {status !== 'unknown' && (
                <Text color="secondary" hasTabularNumbers>
                  · {formatRelativeExpiry(currentMed.expiry, today)}
                </Text>
              )}
            </HStack>

            {status !== 'unknown' && (
              <Text type="supporting" color="secondary" hasTabularNumbers>
                Exp {formatExpiryDate(currentMed.expiry)}
              </Text>
            )}
          </HStack>

          <TabList
            aria-label="Medicine detail sections"
            className="max-sm:[&_.astryx-tab]:min-h-11"
            value={activeTab}
            onChange={(val) =>
              setActiveTab(val as 'overview' | 'schedule' | 'report')
            }
            layout="fill"
            hasDivider
          >
            <Tab value="overview" label="Overview" />
            <Tab
              value="schedule"
              label={
                !isMobile && schedule.length > 0
                  ? `Schedule (${schedule.length})`
                  : 'Schedule'
              }
            />
            <Tab value="report" label="AI Report" />
          </TabList>

          {activeTab === 'overview' && (
            <VStack gap={4}>
              <MetadataList columns={2} label={{ position: 'top' }}>
                <MetadataListItem
                  label={expiryEntries.length > 1 ? 'Earliest expiry' : 'Expiry Date'}
                  icon={<Calendar className="w-4 h-4 text-secondary" />}
                >
                  <Text hasTabularNumbers>
                    {formatExpiryDate(currentMed.expiry)}
                  </Text>
                </MetadataListItem>

                <MetadataListItem
                  label="Quantity"
                  icon={<Package className="w-4 h-4 text-secondary" />}
                >
                  <Text>{currentMed.quantity || 'Not specified'}</Text>
                </MetadataListItem>

                <MetadataListItem
                  label="Manufacturer"
                  icon={<FileText className="w-4 h-4 text-secondary" />}
                >
                  <Text>{currentMed.manufacturer || 'Not specified'}</Text>
                </MetadataListItem>

                <MetadataListItem
                  label="Expiry Alert Window"
                  icon={<Bell className="w-4 h-4 text-secondary" />}
                >
                  <Text hasTabularNumbers>{reminderDays} days before expiry</Text>
                </MetadataListItem>

                {currentMed.composition && (
                  <MetadataListItem
                    label="Composition"
                    icon={<FlaskConical className="size-4 text-secondary" />}
                    className="col-span-full"
                  >
                    <Text className="whitespace-pre-line wrap-anywhere">{currentMed.composition}</Text>
                  </MetadataListItem>
                )}
              </MetadataList>

              {isOpen && currentMed.hasScanPhoto && (
                <MedicineScanPhoto key={currentMed.id} medicineId={currentMed.id} userId={currentMed.userId} />
              )}

              {hasBatches && (
                <VStack gap={2}>
                  <Heading level={4}>Expiry batches</Heading>
                  <List density="compact" edge="flush" hasDividers aria-label="Expiry batches">
                    {expiryEntries.map(({ expiry, quantity }) => {
                      const batchStatus = getExpiryStatus(expiry, reminderDays, today);
                      return (
                        <ListItem
                          key={expiry}
                          label={formatExpiryDate(expiry)}
                          description={<Text type="supporting" color="secondary">{formatRelativeExpiry(expiry, today)}</Text>}
                          startContent={<StatusDot variant={getStatusDotVariant(batchStatus)} label={getStatusLabel(batchStatus)} />}
                          endContent={<Text hasTabularNumbers>{quantity}</Text>}
                        />
                      );
                    })}
                  </List>
                </VStack>
              )}

              {currentMed.notes && (
                <Card variant="muted" padding={3}>
                  <VStack gap={1}>
                    <Heading level={5}>Notes</Heading>
                    <Text color="secondary">{currentMed.notes}</Text>
                  </VStack>
                </Card>
              )}

              <Divider />

              <HStack gap={2} wrap="wrap" className="max-md:grid max-md:grid-cols-3">
                <Button
                  variant="primary"
                  label="Edit Details"
                  className="max-md:min-h-11"
                  icon={isMobile ? undefined : <Edit3 className="w-4 h-4" />}
                  onClick={() => onEdit(currentMed)}
                >
                  {isMobile ? 'Edit' : undefined}
                </Button>
                <Button
                  variant="secondary"
                  className="max-md:min-h-11"
                  label={
                    currentMed.aiDetails ? 'View Safety Report' : 'Generate AI Report'
                  }
                  icon={isMobile ? undefined : <Sparkles className="w-4 h-4" />}
                  onClick={() => {
                    setActiveTab('report');
                    if (!currentMed.aiDetails && !isAiLoading) {
                      void onGenerateAiReport(currentMed);
                    }
                  }}
                >
                  {isMobile ? 'Report' : undefined}
                </Button>
                <Button
                  variant="ghost"
                  label="Remove"
                  className="max-md:min-h-11 max-md:text-error"
                  icon={isMobile ? undefined : <Trash2 className="w-4 h-4 text-error" />}
                  onClick={() => setIsDeleteConfirmOpen(true)}
                />
              </HStack>
            </VStack>
          )}

          {activeTab === 'schedule' && (
            <VStack gap={5}>
              <VStack gap={2}>
                <HStack justify="between" align="center">
                  <Heading level={4}>Daily Dosage Times</Heading>
                  {isSaving && (
                    <Text type="supporting" color="secondary">
                      Saving...
                    </Text>
                  )}
                </HStack>
                <Text type="supporting" color="secondary">
                  Add recurring times to keep this medicine in your daily schedule.
                </Text>

                <HStack gap={2} align="center" wrap="wrap" paddingBlockStart={1}>
                  <input
                    aria-label="Custom dosage time"
                    type="time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="h-9 min-w-0 px-3 rounded-md border border-border bg-surface text-primary font-mono text-sm focus:outline-none focus:ring-2 focus:ring-accent max-sm:h-11 max-sm:flex-1"
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    label="Add Time"
                    className="max-sm:min-h-11"
                    icon={<Plus className="w-4 h-4" />}
                    isDisabled={isSaving || schedule.includes(newTime)}
                    onClick={() => void handleAddTime(newTime)}
                  />
                </HStack>

                <HStack gap={1.5} wrap="wrap" paddingBlockStart={1}>
                  {PRESET_TIMES.map((preset) => (
                    <Button
                      key={preset}
                      size="sm"
                      variant="secondary"
                      label={`+ ${preset}`}
                      className="max-sm:min-h-11"
                      isDisabled={isSaving || schedule.includes(preset)}
                      onClick={() => void handleAddTime(preset)}
                    />
                  ))}
                </HStack>
              </VStack>

              {schedule.length === 0 ? (
                <Card variant="muted" padding={4}>
                  <EmptyState
                    isCompact
                    title="No dosage reminders yet"
                    description="Add a daily time above to track doses for this medicine."
                    icon={<Clock className="w-6 h-6 text-secondary" />}
                  />
                </Card>
              ) : (
                <List density="compact" hasDividers>
                  {schedule.map((time) => (
                    <ListItem
                      key={time}
                      itemKey={time}
                      label={
                        <Text weight="semibold" hasTabularNumbers>
                          {time}
                        </Text>
                      }
                      description="Daily reminder"
                      startContent={<Clock className="w-4 h-4 text-accent" />}
                      endContent={
                        <IconButton
                          label={`Remove ${time}`}
                          variant="ghost"
                          size="sm"
                          className="max-sm:min-h-11 max-sm:min-w-11"
                          icon={<X className="w-4 h-4" />}
                          isDisabled={isSaving}
                          onClick={() => void handleRemoveTime(time)}
                        />
                      }
                    />
                  ))}
                </List>
              )}

              <Divider />

              <VStack gap={2}>
                <Heading level={4}>Expiry Alert Lead Time</Heading>
                <Text type="supporting" color="secondary">
                  Flag this medicine as expiring soon when within this window.
                </Text>
                <SegmentedControl
                  label="Expiry alert lead time"
                  layout="fill"
                  size="sm"
                  value={String(reminderDays)}
                  isDisabled={isSaving}
                  onChange={(val) => void onChangeReminder(currentMed.id, Number(val))}
                >
                  {REMINDER_DAYS.map((d) => (
                    <SegmentedControlItem key={d} value={d} label={`${d}d`} className="max-sm:min-h-11" />
                  ))}
                </SegmentedControl>
              </VStack>
            </VStack>
          )}

          {activeTab === 'report' && (
            <VStack gap={4}>
              {aiError && <Banner status="error" title={aiError} />}

              {!currentMed.aiDetails ? (
                <Card variant="muted" padding={5}>
                  <VStack gap={3}>
                    <EmptyState
                      isCompact
                      title="AI Safety Report"
                      description={`Generate a clinical reference for ${currentMed.name} covering uses, dosage guidance, side effects, and storage.`}
                      icon={<Sparkles className="w-6 h-6 text-accent" />}
                      actions={
                        <Button
                          variant="primary"
                          label="Generate Safety Report"
                          className="max-sm:min-h-11"
                          icon={<Sparkles className="w-4 h-4" />}
                          isDisabled={isAiLoading}
                          onClick={() => void onGenerateAiReport(currentMed)}
                        />
                      }
                    />
                    {isAiLoading && reportSkeleton}
                  </VStack>
                </Card>
              ) : (
                <VStack gap={3}>
                  <HStack justify="between" align="center">
                    <HStack gap={1.5} align="center">
                      <Sparkles className="w-4 h-4 text-accent" />
                      <Heading level={4}>Clinical Reference</Heading>
                    </HStack>
                    <Button
                      variant="ghost"
                      size="sm"
                      label="Refresh"
                      className="max-sm:min-h-11"
                      icon={<RefreshCw className="w-3.5 h-3.5" />}
                      isDisabled={isAiLoading}
                      onClick={() => void onGenerateAiReport(currentMed)}
                    />
                  </HStack>

                  <Card variant="muted" padding={4}>
                    {isAiLoading ? reportSkeleton : (
                      <VStack className="prose prose-sm max-w-none text-primary prose-headings:text-primary prose-strong:text-primary prose-li:text-secondary prose-p:text-secondary">
                        <ReactMarkdown disallowedElements={['img']}>{currentMed.aiDetails}</ReactMarkdown>
                      </VStack>
                    )}
                  </Card>
                </VStack>
              )}
            </VStack>
          )}
        </VStack>
      </Drawer>

      <AlertDialog
        isOpen={isDeleteConfirmOpen}
        onOpenChange={(open) => {
          setIsDeleteConfirmOpen(open);
          setDeleteError(null);
        }}
        title={`Remove ${currentMed.name}?`}
        description={deleteError || (currentMed.hasScanPhoto
          ? 'This permanently deletes the medicine, its dosage schedule, and its scan photo from your cabinet.'
          : 'This permanently deletes the medicine record and its dosage schedule from your cabinet.')}
        actionLabel="Remove Medicine"
        cancelLabel="Keep"
        actionVariant="destructive"
        isActionLoading={isDeleting}
        onAction={handleConfirmDelete}
      />
    </>
  );
}
