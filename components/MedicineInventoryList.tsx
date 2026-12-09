import { useId } from 'react';
import { ChevronRight } from 'lucide-react';
import { Heading } from '@astryxdesign/core/Heading';
import { List, ListItem } from '@astryxdesign/core/List';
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
  today: Date;
  selectedId: string | null;
  onSelect: (medicine: Medicine) => void;
}

const columns = 'grid-cols-12';

export default function MedicineInventoryList({
  medicines,
  today,
  selectedId,
  onSelect,
}: MedicineInventoryListProps) {
  const headingId = useId();

  return (
    <Section variant="section" padding={0} className="@container max-md:mx-0">
      <HStack
        paddingInline={4}
        paddingBlock={3}
        gap={1}
        align="center"
        className={`grid ${columns} border-b border-border`}
      >
        <HStack gap={3} align="center" justify="between" wrap="wrap" className="col-span-12 @xl:col-span-6 @xl:justify-start">
          <Heading id={headingId} level={3}>Inventory</Heading>
          <Text type="supporting" color="secondary" role="status" hasTabularNumbers>
            {medicines.length} {medicines.length === 1 ? 'medicine' : 'medicines'} shown
          </Text>
        </HStack>
        <Text aria-hidden="true" type="supporting" color="secondary" className="col-span-2 hidden @xl:block">
          Stock &amp; doses
        </Text>
        <Text aria-hidden="true" type="supporting" color="secondary" className="col-span-3 hidden @xl:block">
          Expiry
        </Text>
      </HStack>

      <List aria-labelledby={headingId} density="balanced" edge="flush" hasDividers>
        {medicines.map((medicine) => {
          const status = getExpiryStatus(medicine.expiry, medicine.reminderDaysBeforeExpiry, today);
          const hasExpiry = status !== 'unknown';
          const statusLabel = getStatusLabel(status);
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
              label={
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
                        {hasMultipleDates && 'Earliest '}{formatExpiryDate(medicine.expiry)}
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
              }
              onClick={() => onSelect(medicine)}
            />
          );
        })}
      </List>
    </Section>
  );
}
