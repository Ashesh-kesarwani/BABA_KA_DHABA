import type { ReactNode } from 'react'
import { AppShell } from '@/components/app-shell'

export default function MenuExtrasLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>
}
