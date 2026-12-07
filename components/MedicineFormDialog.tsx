'use client';

import React, { useRef, useState } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { TextInput } from '@astryxdesign/core/TextInput';
import { DateInput, type DateInputEntryError } from '@astryxdesign/core/DateInput';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Button } from '@astryxdesign/core/Button';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Banner } from '@astryxdesign/core/Banner';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import { Calendar, Pill } from 'lucide-react';
import { parseExpiryDate, type MedicineFormValues } from '@/lib/medicine-utils';

type ISODate = `${number}${number}${number}${number}-${number}${number}-${number}${number}`;

function isISODate(value: string): value is ISODate {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && parseExpiryDate(value) !== null;
}

interface MedicineFormDialogProps {
  isOpen: boolean;
  isEditing: boolean;
  initialValues: MedicineFormValues;
  isSubmitting: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSubmit: (values: MedicineFormValues) => Promise<void>;
}

const ALERT_LEAD_OPTIONS = ['3', '7', '14', '30'] as const;

export default function MedicineFormDialog({
  isOpen,
  isEditing,
  initialValues,
  isSubmitting,
  onOpenChange,
  onSubmit,
}: MedicineFormDialogProps) {
  const [values, setValues] = useState<MedicineFormValues>(initialValues);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const expiryEntryError = useRef<DateInputEntryError | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.name.trim()) {
      setErrorMessage('Please enter a medicine name.');
      return;
    }
    if (expiryEntryError.current || !isISODate(values.expiry)) {
      setErrorMessage('Please select or enter a valid expiry date.');
      return;
    }
    setErrorMessage(null);
    try {
      await onSubmit({
        ...values,
        name: values.name.trim(),
        purpose: values.purpose.trim(),
        quantity: values.quantity.trim(),
        manufacturer: values.manufacturer.trim(),
        notes: values.notes.trim(),
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save medicine.'
      );
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      width={520}
      maxHeight="88dvh"
      purpose="form"
    >
      <DialogHeader
        title={isEditing ? 'Edit Medicine' : 'Add Medicine'}
        subtitle={
          isEditing
            ? 'Update packaging details and expiry alert preferences.'
            : 'Record a medicine manually or review scanned details.'
        }
        onOpenChange={onOpenChange}
        hasDivider
      />

      <form onSubmit={handleSubmit}>
        <VStack gap={4} paddingBlockStart={4}>
          {errorMessage && (
            <Banner status="error" title={errorMessage} />
          )}

          <FormLayout>
            <TextInput
              label="Medicine Name"
              isRequired
              value={values.name}
              onChange={(name) => setValues((prev) => ({ ...prev, name }))}
              placeholder="e.g. Paracetamol 500mg"
              startIcon={<Pill className="w-4 h-4" />}
              width="100%"
            />

            <TextInput
              label="Purpose / Indication"
              isOptional
              value={values.purpose}
              onChange={(purpose) => setValues((prev) => ({ ...prev, purpose }))}
              placeholder="e.g. Fever & pain relief"
              width="100%"
            />

            <DateInput
              label="Expiry Date"
              isRequired
              value={isISODate(values.expiry) ? values.expiry : undefined}
              onEntryErrorChange={(error) => {
                expiryEntryError.current = error;
              }}
              onChange={(expiry) =>
                setValues((prev) => ({ ...prev, expiry: expiry || '' }))
              }
              width="100%"
            />

            <HStack gap={3} wrap="wrap">
              <TextInput
                label="Quantity"
                isOptional
                value={values.quantity}
                onChange={(quantity) =>
                  setValues((prev) => ({ ...prev, quantity }))
                }
                placeholder="e.g. 24 tablets"
                width="100%"
                containerClassName="flex-1 min-w-[160px]"
              />

              <TextInput
                label="Manufacturer"
                isOptional
                value={values.manufacturer}
                onChange={(manufacturer) =>
                  setValues((prev) => ({ ...prev, manufacturer }))
                }
                placeholder="e.g. Generic Pharma"
                width="100%"
                containerClassName="flex-1 min-w-[160px]"
              />
            </HStack>

            <VStack gap={1.5}>
              <HStack gap={1.5} align="center">
                <Calendar className="w-3.5 h-3.5 text-secondary" />
                <Text type="label">Expiry Alert Lead Time</Text>
              </HStack>
              <SegmentedControl
                label="Expiry alert lead time"
                layout="fill"
                size="sm"
                value={String(values.reminderDaysBeforeExpiry || 7)}
                onChange={(val) =>
                  setValues((prev) => ({
                    ...prev,
                    reminderDaysBeforeExpiry: Number(val),
                  }))
                }
              >
                {ALERT_LEAD_OPTIONS.map((days) => (
                  <SegmentedControlItem
                    key={days}
                    value={days}
                    label={`${days} days`}
                  />
                ))}
              </SegmentedControl>
            </VStack>

            <TextArea
              label="Notes"
              isOptional
              rows={3}
              value={values.notes}
              onChange={(notes) => setValues((prev) => ({ ...prev, notes }))}
              placeholder="Take after meals, keep refrigerated, etc."
              width="100%"
            />
          </FormLayout>

          <HStack gap={2} justify="end" paddingBlockStart={2}>
            <Button
              variant="secondary"
              label="Cancel"
              isDisabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            />
            <Button
              type="submit"
              variant="primary"
              label={isEditing ? 'Save Changes' : 'Add to Cabinet'}
              isLoading={isSubmitting}
            />
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}
