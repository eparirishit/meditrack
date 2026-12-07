'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import {
  Camera,
  Clock,
  LogOut,
  Moon,
  Package,
  Pill,
  Plus,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type UpdateData,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/hooks/use-auth';
import { useIsMobile } from '@/hooks/use-mobile';
import { useThemeMode } from '@/app/providers';
import { firestoreFailure } from '@/lib/firebase-errors';
import { getMedicineDetails, type ScannedMedicineResult } from '@/lib/medicine-ai';
import {
  getExpiryStatus,
  type Medicine,
  type MedicineFormValues,
} from '@/lib/medicine-utils';

import { AppShell } from '@astryxdesign/core/AppShell';
import {
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
} from '@astryxdesign/core/SideNav';
import { MobileNavToggle } from '@astryxdesign/core/MobileNav';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
} from '@astryxdesign/core/Layout';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { Grid } from '@astryxdesign/core/Grid';
import { Section } from '@astryxdesign/core/Section';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Center } from '@astryxdesign/core/Center';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Divider } from '@astryxdesign/core/Divider';

import MedicineInventoryList from './MedicineInventoryList';
import MedicineScanner from './MedicineScanner';
import MedicineFormDialog from './MedicineFormDialog';
import MedicineDetailDrawer from './MedicineDetailDrawer';
import ScheduleView from './ScheduleView';
import AiAssistantView from './AiAssistantView';

type NavDestination = 'cabinet' | 'schedule' | 'ai';
type StatusFilter = 'all' | 'expired' | 'soon' | 'good';

const EMPTY_FORM_VALUES: MedicineFormValues = {
  name: '',
  expiry: '',
  purpose: '',
  quantity: '',
  manufacturer: '',
  notes: '',
  reminderDaysBeforeExpiry: 7,
};

export default function Dashboard() {
  const { user, logOut } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const isMobile = useIsMobile();

  const [activeNav, setActiveNav] = useState<NavDestination>('cabinet');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const [selectedMedId, setSelectedMedId] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medicine | null>(null);
  const [formInitialValues, setFormInitialValues] =
    useState<MedicineFormValues>(EMPTY_FORM_VALUES);
  const [isFormSubmitting, setIsFormSubmitting] = useState(false);

  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isSavingDetail, setIsSavingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // AppShell hides the drawer on wider screens and leaves its controlled state to the caller.
  if (!isMobile && mobileNavOpen) {
    setMobileNavOpen(false);
  }

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'medicines'),
      where('userId', '==', user.uid),
      orderBy('expiry', 'asc')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const meds = snapshot.docs.map((snap) => ({
          ...snap.data(),
          id: snap.id,
        })) as Medicine[];
        setMedicines(meds);
        setLoading(false);
      },
      (error) => {
        setLoadError(firestoreFailure(error, 'load').message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, loadAttempt]);

  const selectedMed = useMemo(
    () => medicines.find((m) => m.id === selectedMedId) ?? null,
    [medicines, selectedMedId]
  );

  const stats = useMemo(() => {
    let expired = 0;
    let soon = 0;
    let good = 0;

    medicines.forEach((m) => {
      const status = getExpiryStatus(
        m.expiry,
        m.reminderDaysBeforeExpiry ?? 30
      );
      if (status === 'expired') expired += 1;
      else if (status === 'soon') soon += 1;
      else good += 1;
    });

    return {
      total: medicines.length,
      expired,
      soon,
      good,
    };
  }, [medicines]);

  const todayDosesCount = useMemo(() => {
    return medicines.reduce(
      (sum, m) => sum + (m.dosageSchedule?.length ?? 0),
      0
    );
  }, [medicines]);

  const filteredMedicines = useMemo(() => {
    const queryLower = search.trim().toLowerCase();
    return medicines.filter((m) => {
      const matchesText =
        !queryLower ||
        m.name.toLowerCase().includes(queryLower) ||
        (m.purpose || '').toLowerCase().includes(queryLower) ||
        (m.manufacturer || '').toLowerCase().includes(queryLower);

      if (!matchesText) return false;
      if (filter === 'all') return true;
      return (
        getExpiryStatus(m.expiry, m.reminderDaysBeforeExpiry ?? 30) === filter
      );
    });
  }, [medicines, search, filter]);

  const openAddDialog = (prefill?: Partial<MedicineFormValues>) => {
    setEditingMed(null);
    setFormInitialValues({
      ...EMPTY_FORM_VALUES,
      ...prefill,
    });
    setIsFormOpen(true);
  };

  const openEditDialog = (med: Medicine) => {
    setEditingMed(med);
    setFormInitialValues({
      name: med.name || '',
      expiry: med.expiry || '',
      purpose: med.purpose || '',
      quantity: med.quantity || '',
      manufacturer: med.manufacturer || '',
      notes: med.notes || '',
      reminderDaysBeforeExpiry: med.reminderDaysBeforeExpiry ?? 30,
    });
    setIsFormOpen(true);
  };

  const handleOpenDetail = (med: Medicine) => {
    setAiError(null);
    setDetailError(null);
    setSelectedMedId(med.id);
    setIsDrawerOpen(true);
  };

  const handleFormSubmit = async (values: MedicineFormValues) => {
    if (!user) return;
    setIsFormSubmitting(true);
    try {
      if (editingMed) {
        const ref = doc(db, 'medicines', editingMed.id);
        await runTransaction(db, async (transaction) => {
          const current = await transaction.get(ref);
          transaction.update(ref, {
            ...values,
            ...(current.get('name') !== values.name ? { aiDetails: '' } : {}),
            updatedAt: serverTimestamp(),
          });
        });
      } else {
        await addDoc(collection(db, 'medicines'), {
          ...values,
          dosageSchedule: [],
          userId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setIsFormOpen(false);
      setEditingMed(null);
    } catch (error) {
      throw firestoreFailure(error, 'save');
    } finally {
      setIsFormSubmitting(false);
    }
  };

  const handleUpdateMedicine = async (
    id: string,
    updates: UpdateData<Medicine>
  ) => {
    setIsSavingDetail(true);
    setDetailError(null);
    try {
      await updateDoc(doc(db, 'medicines', id), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      setDetailError(firestoreFailure(error, 'update').message);
    } finally {
      setIsSavingDetail(false);
    }
  };

  const handleDeleteMedicine = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'medicines', id));
      if (selectedMedId === id) {
        setIsDrawerOpen(false);
        setSelectedMedId(null);
      }
    } catch (error) {
      throw firestoreFailure(error, 'remove');
    }
  };

  const handleGenerateAiReport = async (med: Medicine) => {
    if (!user || isAiLoading) return;
    setAiError(null);
    setIsAiLoading(true);
    try {
      const report = await getMedicineDetails(med.name, user.uid);
      try {
        const ref = doc(db, 'medicines', med.id);
        await runTransaction(db, async (transaction) => {
          const current = await transaction.get(ref);
          if (current.get('name') !== med.name) return;
          transaction.update(ref, {
            aiDetails: report,
            updatedAt: serverTimestamp(),
          });
        });
      } catch (error) {
        throw firestoreFailure(error, 'update');
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Failed to generate AI safety report.'
      );
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleScanComplete = (data: ScannedMedicineResult) => {
    setIsScannerOpen(false);
    openAddDialog({
      name: data.name || '',
      expiry: data.expiry || '',
      purpose: data.purpose || '',
      quantity: data.quantity || '',
      manufacturer: data.manufacturer || '',
    });
  };

  const pageTitle =
    activeNav === 'cabinet'
      ? 'Medicine Cabinet'
      : activeNav === 'schedule'
      ? 'Schedule & Alerts'
      : 'AI Assistant';

  if (loading) {
    return (
      <Center minHeight="100dvh">
        <Spinner size="lg" label="Loading cabinet" />
      </Center>
    );
  }

  if (loadError) {
    return (
      <Center minHeight="100dvh">
        <EmptyState
          title={loadError}
          actions={
            <HStack gap={2}>
              <Button
                label="Retry"
                variant="primary"
                onClick={() => {
                  setLoadError(null);
                  setLoading(true);
                  setLoadAttempt((attempt) => attempt + 1);
                }}
              />
              <Button label="Sign out" variant="secondary" onClick={() => void logOut()} />
            </HStack>
          }
        />
      </Center>
    );
  }

  const sideNavElement = (
    <SideNav
      header={
        <SideNavHeading
          heading="MediTrack"
          subheading="Personal Cabinet"
          icon={<Image src="/icon.svg" alt="" width={28} height={28} className="size-7" />}
        />
      }
      topContent={
        <VStack gap={2}>
          <Button
            variant="primary"
            width="100%"
            label="Scan Photo"
            icon={<Camera className="w-4 h-4" />}
            onClick={() => {
              setMobileNavOpen(false);
              setIsScannerOpen(true);
            }}
          />
          <Button
            variant="secondary"
            width="100%"
            label="Add Manually"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setMobileNavOpen(false);
              openAddDialog();
            }}
          />
        </VStack>
      }
      footer={
        <VStack gap={2}>
          <Divider />
          <HStack justify="between" align="center" gap={2}>
            <HStack gap={2} align="center" className="min-w-0">
              <Avatar
                size="sm"
                src={user?.photoURL || undefined}
                name={user?.displayName || user?.email || 'Account'}
              />
              <VStack className="min-w-0">
                <Text type="label" maxLines={1}>
                  {user?.displayName || 'Cabinet Owner'}
                </Text>
                <Text type="supporting" color="secondary" maxLines={1}>
                  {user?.email || ''}
                </Text>
              </VStack>
            </HStack>
            <IconButton
              label="Sign out"
              variant="ghost"
              size="sm"
              icon={<LogOut className="w-4 h-4" />}
              onClick={() => void logOut()}
            />
          </HStack>
        </VStack>
      }
    >
      <SideNavSection title="Workspace">
        <SideNavItem
          label="Cabinet"
          icon={<Package className="w-4 h-4" />}
          isSelected={activeNav === 'cabinet'}
          endContent={
            medicines.length > 0 ? (
              <Badge label={medicines.length} variant="neutral" />
            ) : undefined
          }
          onClick={() => {
            setActiveNav('cabinet');
            setMobileNavOpen(false);
          }}
        />
        <SideNavItem
          label="Schedule & Alerts"
          icon={<Clock className="w-4 h-4" />}
          isSelected={activeNav === 'schedule'}
          endContent={
            todayDosesCount > 0 ? (
              <Badge label={todayDosesCount} variant="neutral" />
            ) : undefined
          }
          onClick={() => {
            setActiveNav('schedule');
            setMobileNavOpen(false);
          }}
        />
        <SideNavItem
          label="AI Assistant"
          icon={<Sparkles className="w-4 h-4" />}
          isSelected={activeNav === 'ai'}
          onClick={() => {
            setActiveNav('ai');
            setMobileNavOpen(false);
          }}
        />
      </SideNavSection>
    </SideNav>
  );

  return (
    <>
      <AppShell
        sideNav={sideNavElement}
        mobileNav={{
          breakpoint: 'md',
          hasToggle: false,
          isOpen: mobileNavOpen,
          onOpenChange: setMobileNavOpen,
        }}
      >
        <Layout
          contentWidth={960}
          header={
            <LayoutHeader hasDivider>
              <HStack align="center" width="100%" gap={2}>
                <HStack gap={2} align="center" className="min-w-0 flex-1">
                  <MobileNavToggle label="Open navigation" className="shrink-0 max-md:min-h-11 max-md:min-w-11" />
                  <Heading level={2} wordBreak="break-word" className="min-w-0 max-md:text-lg">
                    {pageTitle}
                  </Heading>
                </HStack>

                <IconButton
                  label={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                  variant="ghost"
                  size="sm"
                  className="max-md:min-h-11 max-md:min-w-11"
                  icon={mode === 'light' ? <Moon className="size-4" /> : <Sun className="size-4" />}
                  onClick={toggleMode}
                />

                <HStack gap={2} align="center" className="hidden md:flex">
                  <Button
                    variant="secondary"
                    size="sm"
                    label="Scan"
                    icon={<Camera className="w-4 h-4" />}
                    onClick={() => setIsScannerOpen(true)}
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    label="Add"
                    icon={<Plus className="w-4 h-4" />}
                    onClick={() => openAddDialog()}
                  />
                </HStack>
                {isMobile && (
                  <DropdownMenu
                    button={{
                      label: 'Add medicine',
                      variant: 'primary',
                      size: 'lg',
                      isIconOnly: true,
                      icon: <Plus aria-hidden="true" className="size-6" />,
                      elevation: activeNav === 'cabinet' ? 'med' : 'none',
                      className: activeNav === 'cabinet'
                        ? 'fixed bottom-4 end-4 z-20 size-14 rounded-full md:hidden'
                        : 'size-11 rounded-full md:hidden',
                    }}
                    placement={activeNav === 'cabinet' ? 'above' : 'below'}
                    alignment="end"
                    items={[
                      {
                        label: 'Scan packaging',
                        icon: <Camera aria-hidden="true" className="size-4" />,
                        onClick: () => setIsScannerOpen(true),
                      },
                      {
                        label: 'Add manually',
                        icon: <Plus aria-hidden="true" className="size-4" />,
                        onClick: () => openAddDialog(),
                      },
                    ]}
                  />
                )}
              </HStack>
            </LayoutHeader>
          }
          content={
            <LayoutContent
              padding={activeNav === 'ai' ? 2 : 5}
              role="main"
            >
              {activeNav === 'cabinet' && (
                <VStack gap={5} className="max-md:pb-20">
                  {stats.expired > 0 && (
                    <Banner
                      status="error"
                      title={`${stats.expired} ${
                        stats.expired === 1 ? 'medicine has' : 'medicines have'
                      } expired`}
                      description="Review expired items and dispose of them safely."
                      endContent={
                        <Button
                          size="sm"
                          variant="secondary"
                          label="Show Expired"
                          onClick={() => setFilter('expired')}
                        />
                      }
                    />
                  )}

                  {stats.expired === 0 && stats.soon > 0 && (
                    <Banner
                      status="warning"
                      title={`${stats.soon} ${
                        stats.soon === 1 ? 'medicine is' : 'medicines are'
                      } expiring soon`}
                      description="Check upcoming expiry dates before restocking."
                      endContent={
                        <Button
                          size="sm"
                          variant="secondary"
                          label="Show Soon"
                          onClick={() => setFilter('soon')}
                        />
                      }
                    />
                  )}

                  <Grid columns={{ minWidth: 140 }} gap={3}>
                    {(
                      [
                        {
                          id: 'all',
                          label: 'Total Tracked',
                          value: stats.total,
                          dot: 'neutral' as const,
                        },
                        {
                          id: 'good',
                          label: 'Good',
                          value: stats.good,
                          dot: 'success' as const,
                        },
                        {
                          id: 'soon',
                          label: 'Expiring Soon',
                          value: stats.soon,
                          dot: 'warning' as const,
                        },
                        {
                          id: 'expired',
                          label: 'Expired',
                          value: stats.expired,
                          dot: 'error' as const,
                        },
                      ] as const
                    ).map((tile) => {
                      const isSelected = filter === tile.id;
                      return (
                        <button
                          key={tile.id}
                          type="button"
                          onClick={() => setFilter(tile.id)}
                          className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-border-strong bg-surface shadow-sm'
                              : 'border-border bg-surface hover:bg-muted'
                          }`}
                        >
                          <VStack gap={1.5}>
                            <HStack gap={1.5} align="center">
                              <StatusDot
                                variant={tile.dot}
                                label={tile.label}
                              />
                              <Text type="supporting" color="secondary">
                                {tile.label}
                              </Text>
                            </HStack>
                            <Heading level={2}>
                              <Text hasTabularNumbers>{tile.value}</Text>
                            </Heading>
                          </VStack>
                        </button>
                      );
                    })}
                  </Grid>

                  <HStack gap={3} align="end" wrap="wrap" justify="between">
                    <TextInput
                      type="search"
                      label="Search cabinet"
                      isLabelHidden
                      placeholder="Search by medicine, purpose, or maker..."
                      startIcon={<Search className="w-4 h-4" />}
                      hasClear
                      value={search}
                      onChange={setSearch}
                      width="100%"
                      containerClassName="flex-1 min-w-[220px]"
                    />

                    <SegmentedControl
                      label="Filter medicines by expiry status"
                      value={filter}
                      size="md"
                      onChange={(val) => setFilter(val as StatusFilter)}
                    >
                      <SegmentedControlItem
                        value="all"
                        label={`All (${stats.total})`}
                      />
                      <SegmentedControlItem
                        value="expired"
                        label={`Expired (${stats.expired})`}
                      />
                      <SegmentedControlItem
                        value="soon"
                        label={`Soon (${stats.soon})`}
                      />
                      <SegmentedControlItem
                        value="good"
                        label={`Good (${stats.good})`}
                      />
                    </SegmentedControl>
                  </HStack>

                  {filteredMedicines.length === 0 ? (
                    <Section variant="muted" padding={6}>
                      <EmptyState
                        title={
                          medicines.length === 0
                            ? 'Your medicine cabinet is empty'
                            : 'No matching medicines'
                        }
                        description={
                          medicines.length === 0
                            ? 'Capture a photo of a medicine box or enter details manually to start tracking expirations and doses.'
                            : 'Adjust your search query or status filter to view other items.'
                        }
                        icon={<Pill className="w-7 h-7 text-accent" />}
                        actions={
                          medicines.length === 0 ? (
                            <HStack gap={2} wrap="wrap" justify="center">
                              <Button
                                variant="primary"
                                label="Scan Packaging Photo"
                                icon={<Camera className="w-4 h-4" />}
                                onClick={() => setIsScannerOpen(true)}
                              />
                              <Button
                                variant="secondary"
                                label="Add Manually"
                                icon={<Plus className="w-4 h-4" />}
                                onClick={() => openAddDialog()}
                              />
                            </HStack>
                          ) : (
                            <Button
                              variant="secondary"
                              label="Reset Filters"
                              onClick={() => {
                                setSearch('');
                                setFilter('all');
                              }}
                            />
                          )
                        }
                      />
                    </Section>
                  ) : (
                    <MedicineInventoryList
                      medicines={filteredMedicines}
                      selectedId={isDrawerOpen ? selectedMedId : null}
                      onSelect={handleOpenDetail}
                    />
                  )}
                </VStack>
              )}

              {activeNav === 'schedule' && (
                <ScheduleView
                  medicines={medicines}
                  onSelectMedicine={handleOpenDetail}
                />
              )}

              {activeNav === 'ai' && user && <AiAssistantView medicines={medicines} userId={user.uid} />}
            </LayoutContent>
          }
        />
      </AppShell>

      <MedicineDetailDrawer
        medicine={selectedMed}
        isOpen={isDrawerOpen && Boolean(selectedMed)}
        isAiLoading={isAiLoading}
        isSaving={isSavingDetail}
        aiError={aiError}
        detailError={detailError}
        onOpenChange={(open) => {
          setIsDrawerOpen(open);
          if (!open) {
            setAiError(null);
          }
        }}
        onEdit={openEditDialog}
        onDelete={handleDeleteMedicine}
        onChangeReminder={(id, days) =>
          handleUpdateMedicine(id, { reminderDaysBeforeExpiry: days })
        }
        onChangeDose={(id, time, action) =>
          handleUpdateMedicine(id, {
            dosageSchedule: action === 'add' ? arrayUnion(time) : arrayRemove(time),
          })
        }
        onGenerateAiReport={handleGenerateAiReport}
      />

      <MedicineFormDialog
        key={`${isFormOpen}-${editingMed?.id ?? 'new'}-${formInitialValues.name}-${formInitialValues.expiry}`}
        isOpen={isFormOpen}
        isEditing={Boolean(editingMed)}
        initialValues={formInitialValues}
        isSubmitting={isFormSubmitting}
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) setEditingMed(null);
        }}
        onSubmit={handleFormSubmit}
      />

      {isScannerOpen && user && (
        <MedicineScanner
          userId={user.uid}
          onClose={() => setIsScannerOpen(false)}
          onScanComplete={handleScanComplete}
        />
      )}
    </>
  );
}
