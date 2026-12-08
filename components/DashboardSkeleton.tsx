import { AppShell } from '@astryxdesign/core/AppShell';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { SideNav } from '@astryxdesign/core/SideNav';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

export default function DashboardSkeleton({ label }: { label: string }) {
  return (
    <AppShell
      mobileNav={{ hasToggle: false }}
      sideNav={
        <SideNav aria-hidden="true">
          <VStack padding={3} gap={3}>
            <Skeleton width="65%" height="var(--spacing-7)" />
            <Skeleton height="var(--spacing-8)" index={1} />
            <Skeleton height="var(--spacing-8)" index={2} />
            <Skeleton width="65%" height="var(--spacing-4)" index={3} />
            <Skeleton width="80%" height="var(--spacing-4)" index={4} />
          </VStack>
        </SideNav>
      }
    >
      <Text role="status" className="sr-only">{label}</Text>
      <Layout
        contentWidth={960}
        header={
          <LayoutHeader hasDivider>
            <Skeleton width="min(55%, 20ch)" height="var(--spacing-11)" />
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={5}>
            <VStack gap={5} aria-busy="true">
              <Grid columns={{ minWidth: 140 }} gap={3}>
                {[0, 1, 2, 3].map((index) => (
                  <Card key={index} variant="muted" padding={3}>
                    <VStack gap={2}>
                      <Skeleton width="65%" height="var(--spacing-4)" index={index} />
                      <Skeleton width="30%" height="var(--spacing-7)" index={index} />
                    </VStack>
                  </Card>
                ))}
              </Grid>
              <Skeleton height="var(--spacing-8)" index={2} />
              <VStack gap={3}>
                {[0, 1, 2].map((index) => (
                  <VStack key={index} gap={2}>
                    <Divider />
                    <Skeleton width="45%" height="var(--spacing-4)" index={index} />
                    <Skeleton width="70%" height="var(--spacing-3)" index={index} />
                  </VStack>
                ))}
              </VStack>
            </VStack>
          </LayoutContent>
        }
      />
    </AppShell>
  );
}
