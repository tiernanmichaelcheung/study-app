import type { ComponentType } from 'react';
export type ThemeTokens = Partial<
  Record<
    | 'accent'
    | 'accent-foreground'
    | 'background'
    | 'surface'
    | 'foreground'
    | 'muted'
    | 'border'
    | 'radius'
    | 'font',
    string
  >
>;
export interface LearningModule {
  id: string;
  name: string;
  description: string;
  icon: string;
  apiVersion: 1;
  theme?: { light?: ThemeTokens; dark?: ThemeTokens };
  load: () => Promise<{ default: ComponentType }>;
}
