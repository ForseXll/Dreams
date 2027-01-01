'use client';
import { Button } from './ui/button';

import { useAppState } from '../lib/appState';

export default function SignOut({ className }: { className?: string }) {
  const app = useAppState();
  return (
    <Button variant="ghost" className={className} onClick={app.logout}>
      Sign out
    </Button>
  );
}
