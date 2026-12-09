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
  X,
} from 'lucide-react';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  Bytes,
  collection,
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
import { medicineScanPhotoRef } from '@/lib/medicine-scan-photos';
import { readScanPhotoBase64 } from '@/lib/scan-photo';
import {
  getExpiryStatus,
  getMedicineExpiryEntries,
  getStatusDotVariant,
  summarizeExpiryBatches,
  LEGACY_EXPIRY_REMINDER_DAYS,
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
import { MobileNav, MobileNavToggle } from '@astryxdesign/core/MobileNav';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
} from '@astryxdesign/core/Layout';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { Card } from '@astryxdesign/core/Card';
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
import { Selector } from '@astryxdesign/core/Selector';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Center } from '@astryxdesign/core/Center';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Divider } from '@astryxdesign/core/Divider';

import DashboardSkeleton from './DashboardSkeleton';
import MedicineInventoryList from './MedicineInventoryList';
import MedicineScanner from './MedicineScanner';
import MedicineFormDialog from './MedicineFormDialog';
import MedicineDetailDrawer from './MedicineDetailDrawer';
import ScheduleView from './ScheduleView';
import AiAssistantView from './AiAssistantView';
import { useLocalDay } from '@/hooks/use-local-day';

type NavDestination = 'cabinet' | 'schedule' | 'ai';
type StatusFilter = 'all' | 'expired' | 'soon' | 'good';

const EMPTY_FORM_VALUES: MedicineFormValues = {
  name: '',
  composition: '',
  expiry: '',
  purpose: '',
  quantity: '',
  expiryBatches: [],
  manufacturer: '',
  notes: '',
  reminderDaysBeforeExpiry: 7,
};

export default function Dashboard() {
  const { user, logOut } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const isMobile = useIsMobile();
  const today = useLocalDay();

  const [activeNav, setActiveNav] = useState<NavDestination>('cabinet');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [dismissedExpiryAlert, setDismissedExpiryAlert] = useState<string | null>(null);

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const [selectedMedId, setSelectedMedId] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medicine | null>(null);
  const [scanPhoto, setScanPhoto] = useState<string | null>(null);
  const [formInitialValues, setFormInitialValues] =
    useState<MedicineFormValues>(EMPTY_FORM_VALUES);
  const [isFormSubmitting, setIsFormSubmitting] = useState(false);

  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isSavingDetail, setIsSavingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [chatActionsTarget, setChatActionsTarget] = useState<HTMLElement | null>(null);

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
        m.reminderDaysBeforeExpiry,
        today
      );
      if (status === 'expired') expired += 1;
      else if (status === 'soon') soon += 1;
      else if (status === 'good') good += 1;
    });

    return {
      total: medicines.length,
      expired,
      soon,
      good,
    };
  }, [medicines, today]);

  const expiryAlert = stats.expired > 0 ? 'expired' : 'soon';
  const expiryAlertCount = stats[expiryAlert];
  const expiryAlertKey = `${expiryAlert}:${expiryAlertCount}`;
  const filterOptions = [
    { value: 'all', label: `All (${stats.total})` },
    { value: 'expired', label: `Expired (${stats.expired})` },
    { value: 'soon', label: `Soon (${stats.soon})` },
    { value: 'good', label: `Good (${stats.good})` },
  ] satisfies { value: StatusFilter; label: string }[];

  const todayDosesCount = useMemo(() => {
    return medicines.reduce(
      (sum, m) => sum + (m.dosageSchedule?.length ?? 0),
      0
    );
  }, [medicines]);

  const normalizedSearch = search.trim().toLowerCase();
  const filteredMedicines = useMemo(() => {
    return medicines.filter((m) => {
      const matchesText =
        !normalizedSearch ||
        m.name.toLowerCase().includes(normalizedSearch) ||
        (m.composition || '').toLowerCase().includes(normalizedSearch) ||
        (m.purpose || '').toLowerCase().includes(normalizedSearch) ||
        (m.manufacturer || '').toLowerCase().includes(normalizedSearch);

      if (!matchesText) return false;
      if (filter === 'all') return true;
      return (
        getExpiryStatus(m.expiry, m.reminderDaysBeforeExpiry, today) === filter
      );
    });
  }, [medicines, normalizedSearch, filter, today]);

  const openAddDialog = (prefill?: Partial<MedicineFormValues>, photo: string | null = null) => {
    setEditingMed(null);
    setScanPhoto(photo);
    setFormInitialValues({
      ...EMPTY_FORM_VALUES,
      ...prefill,
    });
    setIsFormOpen(true);
  };

  const openEditDialog = (med: Medicine) => {
    setEditingMed(med);
    setScanPhoto(null);
    setFormInitialValues({
      name: med.name || '',
      composition: med.composition ?? '',
      expiry: med.expiry || '',
      purpose: med.purpose || '',
      quantity: med.quantity || '',
      expiryBatches: Array.isArray(med.expiryBatches) ? summarizeExpiryBatches(med.expiryBatches)?.expiryBatches ?? [] : [],
      manufacturer: med.manufacturer || '',
      notes: med.notes || '',
      reminderDaysBeforeExpiry: med.reminderDaysBeforeExpiry ?? LEGACY_EXPIRY_REMINDER_DAYS,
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
        const saved = await runTransaction(db, async (transaction) => {
          const current = await transaction.get(ref);
          const currentMedicine = current.data() as Medicine | undefined;
          if (!currentMedicine || currentMedicine.name !== editingMed.name ||
              (currentMedicine.composition ?? '') !== (editingMed.composition ?? '') ||
              JSON.stringify(getMedicineExpiryEntries(currentMedicine)) !== JSON.stringify(getMedicineExpiryEntries(editingMed))) {
            return false;
          }
          const identityChanged = currentMedicine.name !== values.name ||
            (currentMedicine.composition ?? '') !== values.composition;
          transaction.update(ref, {
            ...values,
            ...(identityChanged ? { aiDetails: '' } : {}),
            updatedAt: serverTimestamp(),
          });
          return true;
        });
        if (!saved) throw new MedicineChangedError();
      } else {
        const record = {
          ...values,
          dosageSchedule: [],
          userId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (scanPhoto) {
          const medicine = doc(collection(db, 'medicines'));
          const photo = medicineScanPhotoRef(user.uid, medicine.id);
          const jpeg = Bytes.fromBase64String(readScanPhotoBase64(scanPhoto));
          await runTransaction(db, async (transaction) => {
            transaction.set(medicine, { ...record, hasScanPhoto: true });
            transaction.set(photo, { jpeg });
          });
        } else {
          await addDoc(collection(db, 'medicines'), record);
        }
      }
      setIsFormOpen(false);
      setEditingMed(null);
      setScanPhoto(null);
    } catch (error) {
      if (error instanceof MedicineChangedError) throw error;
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
    if (!user) return;
    try {
      const medicine = doc(db, 'medicines', id);
      await runTransaction(db, async (transaction) => {
        const current = await transaction.get(medicine);
        if (current.get('hasScanPhoto') === true) {
          transaction.delete(medicineScanPhotoRef(user.uid, id));
        }
        transaction.delete(medicine);
      });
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
      const composition = med.composition ?? '';
      const query = composition ? `${med.name}\nComposition: ${composition}` : med.name;
      const report = await getMedicineDetails(query, user.uid);
      try {
        const ref = doc(db, 'medicines', med.id);
        await runTransaction(db, async (transaction) => {
          const current = await transaction.get(ref);
          if (current.get('name') !== med.name || (current.get('composition') ?? '') !== composition) return;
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

  const handleScanComplete = (data: ScannedMedicineResult, photo: string) => {
    setIsScannerOpen(false);
    openAddDialog({
      name: data.name || '',
      composition: data.composition,
      expiry: data.expiry || '',
      purpose: data.purpose || '',
      quantity: data.quantity || '',
      manufacturer: data.manufacturer || '',
    }, photo);
  };

  const headerGap = isMobile && activeNav !== 'schedule' ? 1 : 2;
  const pageTitle =
    activeNav === 'cabinet'
      ? 'Medicine Cabinet'
      : activeNav === 'schedule'
      ? 'Schedule & Alerts'
      : 'AI Assistant';

  if (loading) {
    return <DashboardSkeleton label="Loading medicine cabinet" />;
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

  const navHeading = (
    <SideNavHeading
      heading="MediTrack"
      subheading="Personal Cabinet"
      icon={<Image src="/icon.svg" alt="" width={28} height={28} className="size-7" />}
    />
  );
  const navFooter = (
    <VStack gap={2} className="shrink-0">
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
  );
  const navLinks = (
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
  );

  return (
    <>
      <AppShell
        sideNav={
          <SideNav header={navHeading} footer={navFooter}>
            {navLinks}
          </SideNav>
        }
        mobileNav={{
          breakpoint: 'md',
          hasToggle: false,
          isOpen: mobileNavOpen,
          onOpenChange: setMobileNavOpen,
          content: (
            <MobileNav side="start" header={navHeading}>
              <VStack gap={3} height="100%">
                <VStack isScrollable className="min-h-0 flex-1">
                  {navLinks}
                </VStack>
                {navFooter}
              </VStack>
            </MobileNav>
          ),
        }}
      >
        <Layout
          contentWidth={960}
          header={
            <LayoutHeader hasDivider>
              <HStack align="center" width="100%" gap={headerGap}>
                <HStack gap={headerGap} align="center" className="min-w-0 flex-1">
                  <MobileNavToggle label="Open navigation" className="shrink-0 max-md:min-h-11 max-md:min-w-11" />
                  <Heading
                    level={2}
                    wordBreak="break-word"
                    className={`min-w-0 ${activeNav === 'schedule' ? 'max-md:text-lg' : 'max-md:text-base'}`}
                  >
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

                {activeNav === 'ai' ? (
                  <HStack ref={setChatActionsTarget} gap={isMobile ? 1 : 2} align="center" className="shrink-0" />
                ) : (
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
                )}
                {isMobile && activeNav !== 'ai' && (
                  <DropdownMenu
                    presentation="bottom-sheet"
                    button={{
                      label: 'Add medicine',
                      variant: 'primary',
                      size: 'lg',
                      isIconOnly: true,
                      icon: <Plus aria-hidden="true" className="size-6" />,
                      className: 'size-11 shrink-0 rounded-md md:hidden',
                    }}
                    items={[
                      {
                        label: 'Scan packaging',
                        description: 'Take or upload a photo',
                        icon: (
                          <Center className="size-10 rounded-md bg-accent-muted text-accent">
                            <Camera aria-hidden="true" className="size-5" />
                          </Center>
                        ),
                        onClick: () => setIsScannerOpen(true),
                      },
                      { type: 'divider' },
                      {
                        label: 'Add manually',
                        description: 'Enter the name and expiry date',
                        icon: (
                          <Center className="size-10 rounded-md bg-muted text-secondary">
                            <Plus aria-hidden="true" className="size-5" />
                          </Center>
                        ),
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
              padding={activeNav === 'ai' ? 2 : isMobile && activeNav === 'cabinet' ? 3 : 5}
              role="main"
            >
              {activeNav === 'cabinet' && (
                <VStack gap={isMobile ? 3 : 4}>
                  {expiryAlertCount > 0 && dismissedExpiryAlert !== expiryAlertKey && (isMobile ? (
                    <HStack align="center" gap={1} paddingInlineStart={3} className="rounded-lg border border-border bg-muted">
                      <StatusDot
                        variant={expiryAlert === 'expired' ? 'error' : 'warning'}
                        label={expiryAlert === 'expired' ? 'Expired' : 'Expiring soon'}
                        aria-hidden="true"
                      />
                      <Text type="supporting" weight="semibold" role="status" className="min-w-0 flex-1">
                        {expiryAlertCount} {expiryAlert === 'expired' ? 'expired' : 'expiring soon'}
                      </Text>
                      <Button
                        size="sm"
                        variant="ghost"
                        label={expiryAlert === 'expired' ? 'View expired medicines' : 'View medicines expiring soon'}
                        className="min-h-11 min-w-11 shrink-0"
                        onClick={() => setFilter(expiryAlert)}
                      >
                        View
                      </Button>
                      <IconButton
                        size="sm"
                        variant="ghost"
                        label="Dismiss expiry notification"
                        icon={<X aria-hidden="true" className="size-4" />}
                        className="min-h-11 min-w-11 shrink-0"
                        onClick={() => setDismissedExpiryAlert(expiryAlertKey)}
                      />
                    </HStack>
                  ) : (
                    <Banner
                      status={expiryAlert === 'expired' ? 'error' : 'warning'}
                      title={expiryAlert === 'expired'
                        ? `${expiryAlertCount} ${expiryAlertCount === 1 ? 'medicine has' : 'medicines have'} expired stock`
                        : `${expiryAlertCount} ${expiryAlertCount === 1 ? 'medicine has' : 'medicines have'} stock expiring soon`}
                      isDismissable
                      dismissLabel="Dismiss expiry notification"
                      onDismiss={() => setDismissedExpiryAlert(expiryAlertKey)}
                      description={expiryAlert === 'expired'
                        ? 'Review expired items and dispose of them safely.'
                        : 'Check upcoming expiry dates before restocking.'}
                      endContent={(
                        <Button
                          size="sm"
                          variant="secondary"
                          label={expiryAlert === 'expired' ? 'Show Expired' : 'Show Soon'}
                          onClick={() => setFilter(expiryAlert)}
                        />
                      )}
                    />
                  ))}

                  {stats.total > 0 && (
                    <HStack gap={isMobile ? 2 : 3} align="end" wrap={isMobile ? 'nowrap' : 'wrap'} justify="between">
                      <TextInput
                        type="search"
                        label="Search cabinet"
                        isLabelHidden
                        placeholder={isMobile ? 'Search medicines…' : 'Search name or ingredient…'}
                        startIcon={<Search className="size-4" />}
                        hasClear
                        value={search}
                        onChange={setSearch}
                        width="100%"
                        containerClassName="min-w-0 flex-1 md:min-w-56"
                        controlClassName={isMobile ? 'min-h-11' : undefined}
                      />
                      {isMobile ? (
                        <Selector
                          label="Filter medicines by expiry status"
                          isLabelHidden
                          options={filterOptions}
                          value={filter}
                          onChange={(value) => setFilter(value as StatusFilter)}
                          presentation="bottom-sheet"
                          variant="secondary"
                          containerClassName="shrink-0"
                          controlClassName="min-h-11"
                        />
                      ) : (
                        <SegmentedControl
                          label="Filter medicines by expiry status"
                          value={filter}
                          size="md"
                          onChange={(value) => setFilter(value as StatusFilter)}
                        >
                          {filterOptions.map(({ value, label }) => (
                            <SegmentedControlItem
                              key={value}
                              value={value}
                              label={label}
                              icon={value !== 'all' && (
                                <StatusDot variant={getStatusDotVariant(value)} label={label} aria-hidden="true" />
                              )}
                            />
                          ))}
                        </SegmentedControl>
                      )}
                    </HStack>
                  )}

                  {filteredMedicines.length === 0 ? (
                    <Card variant="muted" padding={isMobile ? 4 : 6}>
                      <EmptyState
                        isCompact={isMobile}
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
                    </Card>
                  ) : (
                    <MedicineInventoryList
                      medicines={filteredMedicines}
                      filterKey={`${filter}:${normalizedSearch}`}
                      isCompact={isMobile}
                      today={today}
                      selectedId={isDrawerOpen ? selectedMedId : null}
                      onSelect={handleOpenDetail}
                    />
                  )}
                </VStack>
              )}

              {activeNav === 'schedule' && user && (
                <ScheduleView
                  medicines={medicines}
                  today={today}
                  userId={user.uid}
                  onSelectMedicine={handleOpenDetail}
                />
              )}

              {activeNav === 'ai' && user && (
                <AiAssistantView
                  medicines={medicines}
                  userId={user.uid}
                  isMobile={isMobile}
                  headerActionsTarget={chatActionsTarget}
                />
              )}
            </LayoutContent>
          }
        />
      </AppShell>

      <MedicineDetailDrawer
        medicine={selectedMed}
        today={today}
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
        isScanned={Boolean(scanPhoto)}
        initialValues={formInitialValues}
        isSubmitting={isFormSubmitting}
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) {
            setEditingMed(null);
            setScanPhoto(null);
          }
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

class MedicineChangedError extends Error {
  constructor() {
    super('This medicine changed while you were editing. Close the form and reopen it to see the latest details.');
  }
}
