'use client';

import { useState } from 'react';
import Image from 'next/image';
import { CalendarClock, Clock, LockKeyhole, Moon, ScanText, Sun } from 'lucide-react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { Heading } from '@astryxdesign/core/Heading';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useThemeMode } from '@/app/providers';
import { useAuth } from '@/hooks/use-auth';
import cabinetPhoto from '@/public/medicine-cabinet.webp';

const cabinetFeatures = [
  { icon: ScanText, title: 'Scan labels', description: 'Add medicine from a label photo.' },
  { icon: Clock, title: 'Schedule doses', description: 'Set times for each dose.' },
  { icon: CalendarClock, title: 'Track expiry dates', description: 'See what expires soon.' },
];

export default function AuthPage() {
  const { signIn } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const [showSignInError, setShowSignInError] = useState(false);

  async function handleSignIn() {
    try {
      await signIn();
    } catch {
      setShowSignInError(true);
    }
  }

  return (
    <VStack as="main" minHeight="100dvh" className="bg-surface px-6 pb-6 sm:px-10 lg:flex-row lg:justify-center lg:gap-6 lg:p-5">
      <VStack className="min-w-0 py-5 lg:basis-1/2 lg:px-10 lg:py-4">
        <VStack width="100%" className="mx-auto max-w-sm flex-1">
          <HStack as="header" align="center" justify="between" gap={4}>
            <HStack align="center" gap={2}>
              <Image src="/icon.svg" alt="" width={40} height={40} className="size-10 shrink-0" />
              <Text size="xl" weight="bold">MediTrack</Text>
            </HStack>
            <IconButton
              label={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              variant="ghost"
              size="lg"
              className="min-h-11 min-w-11"
              icon={mode === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
              onClick={toggleMode}
            />
          </HStack>

          <VStack
            as="section"
            aria-labelledby="sign-in-title"
            justify="center"
            gap={6}
            paddingBlock={10}
            className="flex-1 motion-safe:transition motion-safe:duration-300 motion-safe:starting:translate-y-2 motion-safe:starting:opacity-0"
          >
            <VStack gap={2}>
              <Heading id="sign-in-title" level={1} type="display-1" textWrap="balance" className="tracking-tight">
                Sign in to MediTrack
              </Heading>
              <Text as="p" type="large" color="secondary" textWrap="pretty">
                See what’s in your medicine cabinet, when to take it, and what’s expiring.
              </Text>
            </VStack>

            <VStack gap={3}>
              <Button
                label="Continue with Google"
                variant="secondary"
                size="lg"
                width="100%"
                className="min-h-12 motion-safe:transition-transform motion-safe:active:scale-99"
                icon={<Image src="/google-mark.svg" alt="" width={18} height={18} />}
                onClick={() => setShowSignInError(false)}
                clickAction={handleSignIn}
              />
              {showSignInError && (
                <Banner role="alert" status="error" title="Google sign-in didn’t finish. Please try again." />
              )}
              <HStack align="center" justify="center" gap={1.5}>
                <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0 text-secondary" />
                <Text as="p" color="secondary" type="supporting">
                  Your cabinet is private to your account.
                </Text>
              </HStack>
            </VStack>
          </VStack>
        </VStack>
      </VStack>

      <VStack
        as="aside"
        aria-labelledby="cabinet-title"
        className="mx-auto w-full max-w-xl min-w-0 overflow-hidden rounded-lg bg-muted lg:mx-0 lg:max-w-3xl lg:flex-1 lg:self-center"
      >
        <Center className="relative aspect-video overflow-hidden lg:aspect-3/2 lg:max-h-96">
          <Image
            src={cabinetPhoto}
            alt=""
            fill
            priority
            unoptimized
            className="object-cover"
          />
        </Center>

        <VStack gap={4} padding={4} className="sm:p-6 xl:p-8">
          <Heading id="cabinet-title" level={2} type="display-3" textWrap="balance" className="tracking-tight">
            Your household medicine cabinet
          </Heading>
          <HStack as="ul" role="list" paddingBlockStart={3} className="flex-col divide-y divide-border-strong border-t border-border-strong sm:flex-row sm:divide-x sm:divide-y-0">
            {cabinetFeatures.map(({ icon: Icon, title, description }) => (
              <VStack
                key={title}
                as="li"
                gap={2}
                className="min-w-0 py-3 first:pt-0 last:pb-0 max-sm:flex-row sm:basis-1/3 sm:px-4 sm:py-0 sm:first:ps-0 sm:last:pe-0 xl:px-6"
              >
                <Icon aria-hidden="true" className="size-5 shrink-0 text-accent" />
                <VStack gap={0.5}>
                  <Text as="h3" weight="semibold">{title}</Text>
                  <Text as="p" color="secondary">{description}</Text>
                </VStack>
              </VStack>
            ))}
          </HStack>
        </VStack>
      </VStack>
    </VStack>
  );
}
