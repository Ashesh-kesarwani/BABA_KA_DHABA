import type { ReactNode } from 'react'

export default function WebsiteTemplate({ children }: { children: ReactNode }) {
  return <div className="animate-page-slide">{children}</div>
}
