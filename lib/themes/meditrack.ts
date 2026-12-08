import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

export const colorModes = ['light', 'dark'] as const;

const typographyRoles = {
  '--text-heading-1-weight': 'var(--font-weight-bold)',
  '--text-heading-2-weight': 'var(--font-weight-bold)',
  '--text-display-1-weight': 'var(--font-weight-bold)',
  '--text-display-1-leading': '1.15',
  '--text-display-2-weight': 'var(--font-weight-bold)',
  '--text-display-3-weight': 'var(--font-weight-semibold)',
  '--text-body-leading': '1.5',
  '--text-large-weight': 'var(--font-weight-normal)',
  '--text-large-leading': '1.5',
};

export const meditrackTheme = defineTheme({
  name: 'meditrack',
  extends: neutralTheme,
  typography: {
    scale: { base: 15, ratio: 1.2 },
    body: { family: 'var(--font-meditrack-sans,system-ui)' },
  },
  adaptations: {
    rules: [
      {
        when: { pointer: 'coarse', width: { below: 'lg' } },
        value: { tokens: typographyRoles },
      },
      {
        when: { width: { below: 'md' } },
        value: {
          components: {
            'side-nav-heading': { base: { minHeight: 'calc(2 * var(--spacing-8))' } },
            'side-nav-item': { base: { minHeight: 'var(--spacing-12)' } },
            'banner-close': {
              base: {
                minWidth: 'var(--spacing-11)',
                minHeight: 'var(--spacing-11)',
              },
            },
          },
        },
      },
    ],
  },
  tokens: {
    ...typographyRoles,
    '--color-background-body': ['#F5F7F6', '#111414'],
    '--color-background-surface': ['#FFFFFF', '#181C1C'],
    '--color-background-card': ['#FFFFFF', '#181C1C'],
    '--color-background-popover': ['#FFFFFF', '#1D2222'],
    '--color-background-muted': ['#EEF2F0', '#202626'],
    '--color-accent': ['#0F766E', '#2DD4BF'],
    '--color-accent-muted': ['#CCFBF1', '#113A36'],
    '--color-on-accent': ['#FFFFFF', '#042F2E'],
    '--color-text-accent': ['#0F766E', '#5EEAD4'],
    '--color-border': ['#0A2E2A17', '#E6F0EE1A'],
    '--color-border-emphasized': ['#CBD5D1', '#313B3A'],
  },
  components: {
    'banner-icon': {
      'status:error': { marginBlockStart: 'var(--spacing-0-5)' },
      'status:warning': { marginBlockStart: 'var(--spacing-0-5)' },
    },
  },
});
