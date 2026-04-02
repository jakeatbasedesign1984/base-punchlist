import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Q4 Punch List — Base',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  )
}
