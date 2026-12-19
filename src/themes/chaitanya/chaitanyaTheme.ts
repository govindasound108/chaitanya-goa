import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

// Chaitanya Academy web app: light frosted glass over the kirtan photo.
// Saffron from the sunset is the accent; logo red stays in the logo.
export const colorModes = ['light'];

const c = (v: string): [string, string] => [v, v];

export const chaitanyaTheme = defineTheme({
  name: 'chaitanya',
  extends: neutralTheme,
  typography: {
    body: {family: 'Jost', fallbacks: '-apple-system, system-ui, sans-serif'},
    heading: {family: 'Jost', fallbacks: '-apple-system, system-ui, sans-serif'},
  },
  radius: {base: 8, multiplier: 1.5},
  tokens: {
    '--color-accent': c('#1f1510'),
    '--color-on-accent': c('#ffffff'),
    '--color-text-accent': c('#a8520c'),
    '--color-icon-accent': c('#c0620f'),
    '--color-background-body': c('#f6efe6'),
    '--color-background-surface': c('#fbf7f2'),
    '--color-background-card': c('#fbf7f2'),
    '--color-background-muted': c('rgba(31,21,16,0.06)'),
    '--color-text-primary': c('#1f1510'),
    '--color-text-secondary': c('#6b5a4d'),
    '--color-border': c('rgba(31,21,16,0.10)'),
  },
});
