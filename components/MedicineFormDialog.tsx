'use client';

import React, { useId, useRef, useState } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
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
  const formId = useId();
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
      width={640}
      maxHeight="92dvh"
      padding={0}
      purpose="form"
    >
      <Layout
        padding={4}
        header={
          <DialogHeader
            title={isEditing ? 'Edit Medicine' : 'Add Medicine'}
            subtitle="Check the medicine name and expiry date against the packaging."
            onOpenChange={onOpenChange}
            endContentEdgeCompensation="inline"
            hasDivider
            className="pb-4"
          />
        }
        content={
          <LayoutContent>
            <VStack as="form" id={formId} onSubmit={handleSubmit} paddingBlock={4}>
              <FormLayout defaultOptionality="optional">
                <VStack gap={3}>
                  <Heading level={3}>Medicine details</Heading>
                  <Grid columns={{ minWidth: 220, max: 2 }} gap={3}>
                    <TextInput
                      label="Medicine Name"
                      isRequired
                      value={values.name}
                      onChange={(name) => setValues((prev) => ({ ...prev, name }))}
                      placeholder="e.g. Paracetamol 500 mg"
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
                  </Grid>
                </VStack>

                <VStack gap={2} padding={3} className="rounded-lg bg-muted">
                  <Heading level={4}>Expiry reminder</Heading>
                  <Text type="supporting" color="secondary">Days before expiry to flag this medicine.</Text>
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
                      <SegmentedControlItem key={days} value={days} label={`${days}d`} />
                    ))}
                  </SegmentedControl>
                </VStack>

                <Divider />

                <VStack gap={3}>
                  <Heading level={3}>Optional details</Heading>
                  <TextInput
                    label="Purpose / Indication"
                    isOptional
                    value={values.purpose}
                    onChange={(purpose) => setValues((prev) => ({ ...prev, purpose }))}
                    placeholder="e.g. Fever and pain relief"
                    width="100%"
                  />
                  <Grid columns={{ minWidth: 180, max: 2 }} gap={3}>
                    <TextInput
                      label="Quantity"
                      isOptional
                      value={values.quantity}
                      onChange={(quantity) => setValues((prev) => ({ ...prev, quantity }))}
                      placeholder="e.g. 24 tablets"
                      width="100%"
                    />
                    <TextInput
                      label="Manufacturer"
                      isOptional
                      value={values.manufacturer}
                      onChange={(manufacturer) => setValues((prev) => ({ ...prev, manufacturer }))}
                      placeholder="e.g. Generic Pharma"
                      width="100%"
                    />
                  </Grid>
                  <TextArea
                    label="Notes"
                    isOptional
                    rows={3}
                    value={values.notes}
                    onChange={(notes) => setValues((prev) => ({ ...prev, notes }))}
                    placeholder="e.g. Keep refrigerated"
                    width="100%"
                  />
                </VStack>
              </FormLayout>
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider padding={4}>
            <VStack gap={2}>
              {errorMessage && <Banner status="error" role="alert" title={errorMessage} />}
              <HStack gap={2} justify="end" className="max-sm:grid max-sm:grid-cols-2">
                <Button
                  variant="secondary"
                  label="Cancel"
                  isDisabled={isSubmitting}
                  className="max-sm:min-h-11"
                  onClick={() => onOpenChange(false)}
                />
                <Button
                  type="submit"
                  form={formId}
                  variant="primary"
                  label={isEditing ? 'Save Changes' : 'Add medicine'}
                  isLoading={isSubmitting}
                  className="max-sm:min-h-11"
                />
              </HStack>
            </VStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
