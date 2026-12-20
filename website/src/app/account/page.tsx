import { Navbar } from '@/components/Navbar'
import { AccountPortal } from '@/components/AccountPortal'
import { fetchLatestRelease } from '@/lib/releases'

export const revalidate = 120

export default async function AccountPage() {
  const release = await fetchLatestRelease()
  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA]">
      <Navbar downloadUrl={release?.downloadUrl} version={release?.version} />
      <main className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <div className="mx-auto mb-10 max-w-lg text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-white">Obsidian ID</h1>
          <p className="mt-2 text-sm text-[#A1A1AA]">
            Crea o gestisci il tuo account protetto da password. Lo stesso account funziona nel
            launcher Windows per bloccare il tuo nickname.
          </p>
        </div>
        <AccountPortal />
      </main>
    </div>
  )
}
