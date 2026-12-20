'use client'

import Link from 'next/link'
import { Download, User } from 'lucide-react'

interface NavbarProps {
  downloadUrl?: string
  version?: string
}

export function Navbar({ downloadUrl = '/#download', version }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#1E1E24] bg-[#09090B]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <img
            src="/logo.png"
            alt="Obsidian Client"
            className="h-7 w-7 rounded-md object-contain"
          />
          <span className="text-[15px] font-semibold tracking-tight text-white">
            Obsidian
          </span>
          {version ? (
            <span className="hidden rounded border border-[#27272F] bg-[#141418] px-1.5 py-0.5 font-mono text-[11px] text-[#A1A1AA] sm:inline-block">
              v{version}
            </span>
          ) : null}
        </Link>

        <nav className="hidden items-center gap-7 text-sm text-[#A1A1AA] md:flex">
          <Link href="/#screenshot" className="transition-colors hover:text-white">
            Screenshot
          </Link>
          <Link href="/#funzionalita" className="transition-colors hover:text-white">
            Funzionalita
          </Link>
          <Link href="/#changelog" className="transition-colors hover:text-white">
            Aggiornamenti
          </Link>
          <Link href="/account" className="transition-colors hover:text-white">
            Account
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/account"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#27272F] bg-[#121216] px-3 text-xs font-medium text-[#E4E4E7] transition-colors hover:border-[#3F3F4A] hover:text-white"
          >
            <User className="h-3.5 w-3.5" />
            <span>Account</span>
          </Link>
          <a
            href={downloadUrl}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#7C3AED] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#6D28D9]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Scarica</span>
          </a>
        </div>
      </div>
    </header>
  )
}
