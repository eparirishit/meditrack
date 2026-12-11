import { useId, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Heading } from '@astryxdesign/core/Heading';
import { List, ListItem } from '@astryxdesign/core/List';
import { Pagination } from '@astryxdesign/core/Pagination';
import { Section } from '@astryxdesign/core/Section';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import {
  formatExpiryDate,
  formatRelativeExpiry,
  getExpiryStatus,
  getStatusDotVariant,
  getStatusLabel,
  type Medicine,
} from '@/lib/medicine-utils';

interface MedicineInventoryListProps {
  medicines: Medicine[];
  filterKey: string;
  isCompact: boolean;
  today: Date;
  selectedId: string | null;
  onSelect: (medicine: Medicine) => void;
}

const columns = 'grid-cols-12';
const pageSize = 10;

export default function MedicineInventoryList({
  medicines,
  filterKey,
  isCompact,
  today,
  selectedId,
  onSelect,
}: MedicineInventoryListProps) {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [pagination, setPagination] = useState({ filterKey, page: 1 });
  const lastPage = Math.max(1, Math.ceil(medicines.length / pageSize));
  const page = pagination.filterKey === filterKey ? Math.min(pagination.page, lastPage) : 1;
  if (page !== pagination.page || filterKey !== pagination.filterKey) {
    setPagination({ filterKey, page });
  }
  const pageStart = (page - 1) * pageSize;

  return (
    <Section variant="section" padding={0} className="@container mx-0">
      <HStack
        paddingInline={4}
        paddingBlock={isCompact ? 2 : 3}
        gap={1}
        align="center"
        className={`grid ${columns} border-b border-border md:rounded-t-lg md:bg-muted`}
      >
        <HStack gap={3} align="center" justify="between" wrap="wrap" className={isCompact ? 'col-span-12' : 'col-span-12 @xl:col-span-6 @xl:justify-start'}>
          <Heading id={headingId} level={3} tabIndex={-1} ref={headingRef}>Inventory</Heading>
          <Text type="supporting" color="secondary" role="status" hasTabularNumbers>
            {medicines.length} {medicines.length === 1 ? 'medicine' : 'medicines'}
          </Text>
        </HStack>
        {!isCompact && (
          <>
            <Text aria-hidden="true" type="supporting" color="secondary" className="col-span-2 hidden @xl:block">
              Stock &amp; doses
            </Text>
            <Text aria-hidden="true" type="supporting" color="secondary" className="col-span-3 hidden @xl:block">
              Expiry
            </Text>
          </>
        )}
      </HStack>

      <List aria-labelledby={headingId} density={isCompact ? 'compact' : 'balanced'} edge="flush" hasDividers>
        {medicines.slice(pageStart, pageStart + pageSize).map((medicine) => {
          const status = getExpiryStatus(medicine.expiry, medicine.reminderDaysBeforeExpiry, today);
          const hasExpiry = status !== 'unknown';
          const statusLabel = getStatusLabel(status);
          const expiryDate = hasExpiry ? formatExpiryDate(medicine.expiry) : '';
          const relativeExpiry = hasExpiry ? formatRelativeExpiry(medicine.expiry, today) : '';
          const dateCount = Array.isArray(medicine.expiryBatches) ? medicine.expiryBatches.length : 0;
          const hasMultipleDates = dateCount > 1;
          const expiryNote = hasMultipleDates ? `${dateCount} expiry dates · ${relativeExpiry}` : status === 'expired'
            ? relativeExpiry
            : [statusLabel, relativeExpiry].filter(Boolean).join(' · ');
          const doseCount = medicine.dosageSchedule?.length ?? 0;
          const quantity = String(medicine.quantity ?? '').trim();
          const description = [medicine.purpose, medicine.manufacturer].filter(Boolean).join(' · ');

          return (
            <ListItem
              key={medicine.id}
              itemKey={medicine.id}
              isSelected={selectedId === medicine.id}
              label={isCompact ? (
                <HStack
                  as="span"
                  align="center"
                  justify="between"
                  gap={2}
                  paddingInline={4}
                  paddingBlock={3}
                  className="min-h-16"
                >
                  <VStack as="span" gap={0.5} className="min-w-0">
                    <Text weight="bold" className="wrap-anywhere">{medicine.name}</Text>
                    <HStack as="span" gap={1.5} align="center">
                      <StatusDot variant={getStatusDotVariant(status)} label={statusLabel} aria-hidden="true" />
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {status === 'good'
                          ? `${hasMultipleDates ? 'Earliest expiry' : 'Expires'} ${expiryDate}`
                          : `${statusLabel}${hasExpiry ? ` · ${hasMultipleDates ? 'Earliest ' : ''}${expiryDate}` : ''}`}
                      </Text>
                    </HStack>
                  </VStack>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-secondary" />
                </HStack>
              ) : (
                <HStack as="span" align="center" paddingInline={4} gap={1} className={`grid ${columns}`}>
                  <VStack as="span" gap={0.5} className="col-span-11 min-w-0 @xl:col-span-6">
                    <Text weight="bold" className="wrap-anywhere">{medicine.name}</Text>
                    {description && (
                      <Text type="supporting" color="secondary" maxLines={2} className="wrap-anywhere">
                        {description}
                      </Text>
                    )}
                  </VStack>

                  <VStack as="span" gap={0} className="col-span-6 col-start-1 row-start-2 min-w-0 @xl:col-span-2 @xl:col-start-7 @xl:row-start-1">
                    <Text type="supporting" color="primary" hasTabularNumbers className="wrap-anywhere">
                      {quantity || 'Stock unrecorded'}
                    </Text>
                    <Text type="supporting" color="secondary" hasTabularNumbers>
                      {doseCount ? `${doseCount} ${doseCount === 1 ? 'dose' : 'doses'} daily` : 'No schedule'}
                    </Text>
                  </VStack>

                  <VStack as="span" gap={0} className="col-span-5 col-start-7 row-start-2 min-w-0 @xl:col-span-3 @xl:col-start-9 @xl:row-start-1">
                    {hasExpiry && (
                      <Text type="supporting" color="primary" weight="semibold" hasTabularNumbers>
                        {hasMultipleDates && 'Earliest '}{expiryDate}
                      </Text>
                    )}
                    <HStack as="span" gap={1.5} align="center">
                      <StatusDot
                        variant={getStatusDotVariant(status)}
                        label={statusLabel}
                        aria-hidden="true"
                      />
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {expiryNote}
                      </Text>
                    </HStack>
                  </VStack>

                  <ChevronRight aria-hidden="true" className="col-start-12 row-span-2 row-start-1 size-4 justify-self-end text-secondary @xl:row-span-1" />
                </HStack>
              )}
              onClick={() => onSelect(medicine)}
            />
          );
        })}
      </List>
      {lastPage > 1 && (
        <HStack justify={isCompact ? 'center' : 'between'} align="center" paddingInline={4} paddingBlock={2} className="border-t border-border max-md:[&_button]:min-h-11 max-md:[&_button]:min-w-11">
          {!isCompact && (
            <Text type="supporting" color="secondary" hasTabularNumbers>
              Showing {pageStart + 1}–{Math.min(pageStart + pageSize, medicines.length)} of {medicines.length}
            </Text>
          )}
          <Pagination
            label="Inventory pagination"
            page={page}
            pageSize={pageSize}
            totalItems={medicines.length}
            variant={isCompact ? 'compact' : 'pages'}
            onChange={(nextPage) => {
              setPagination({ filterKey, page: nextPage });
              headingRef.current?.focus();
            }}
          />
        </HStack>
      )}
    </Section>
  );
}
