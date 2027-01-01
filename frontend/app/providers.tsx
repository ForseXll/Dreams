'use client';

import { TooltipProvider } from '../components/ui/tooltip';
import { Toaster } from 'sonner';
import type { ReactNode } from 'react';
import Page from '../components/Page';
import { AppProvider } from '../lib/appState';

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <AppProvider>
      <TooltipProvider delayDuration={400}>
        <Page>{children}</Page>
        <Toaster theme="system" position="bottom-center" />
      </TooltipProvider>
    </AppProvider>
  );
}
