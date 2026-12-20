import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap'
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap'
})

export const metadata: Metadata = {
  title: 'Obsidian Client — Minecraft Launcher & Mod Suite',
  description:
    'Launcher Minecraft nativo per Windows con boost FPS reale, Auto-OptiFine, Proximity Voice Chat, Party Mode, Schematics 3D e account Obsidian ID.'
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans bg-[#09090B] text-[#FAFAFA] min-h-screen">{children}</body>
    </html>
  )
}
