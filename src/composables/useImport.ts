import { ref } from 'vue'
import type { SessionFile } from '../types'
import { useNav } from './useNav'
import { useSession } from './useSession'
import { importCatalogCsv, importSessionJson, readFileAsText } from './useSessionFile'

export interface Report {
  tone: 'ok' | 'warn' | 'error'
  title: string
  lines: string[]
}

interface PendingSession {
  file: string
  session: SessionFile
  warnings: string[]
}

const report = ref<Report | null>(null)
/** A save that would overwrite recorded draws, waiting for someone to say yes. */
const pending = ref<PendingSession | null>(null)

/** Loading files, however they arrive: picked on the Session tab or dropped on any page. */
export function useImport() {
  const session = useSession()
  const nav = useNav()

  function load({ file, session: next, warnings }: PendingSession) {
    session.replaceSession(next)
    pending.value = null
    report.value = {
      tone: warnings.length ? 'warn' : 'ok',
      title: `Loaded ${file}`,
      lines: [
        `${next.players.length} contenders, ${next.draws.length} draws, ${next.catalog.length} assets.`,
        ...warnings,
      ],
    }
    // Whoever opens a save almost always wants to see the teams, unless something went wrong.
    nav.go(warnings.length ? 'session' : 'ledger')
  }

  async function openSession(file: File) {
    const result = importSessionJson(await readFileAsText(file))
    if (!result.ok || !result.session) {
      report.value = { tone: 'error', title: 'Session not loaded', lines: result.errors }
      nav.go('session')
      return
    }
    const next = { file: file.name, session: result.session, warnings: result.warnings }
    if (session.state.draws.length) pending.value = next
    else load(next)
  }

  async function openCatalog(file: File) {
    nav.go('session')
    const parsed = await importCatalogCsv(file)
    if (parsed.errors.length) {
      report.value = {
        tone: 'error',
        title: `${file.name} rejected, nothing was changed`,
        lines: parsed.errors.slice(0, 12),
      }
      return
    }
    const summary = session.applyCatalog(parsed.units)
    report.value = {
      tone: parsed.warnings.length ? 'warn' : 'ok',
      title: `Loaded ${parsed.units.length} assets from ${file.name}`,
      lines: [
        `${summary.updated} updated, ${summary.added} added, ${summary.removed} removed, ${summary.retained} kept as retired because they were already drawn.`,
        `Draw history untouched: ${session.state.draws.length} draws still recorded.`,
        ...(parsed.repairedCells.length ? [`Repaired ${parsed.repairedCells.length} mis-encoded cells.`] : []),
        ...parsed.warnings,
      ],
    }
  }

  async function openFile(file: File) {
    try {
      if (/\.csv$/i.test(file.name) || file.type === 'text/csv') await openCatalog(file)
      else await openSession(file)
    } catch (error) {
      report.value = { tone: 'error', title: `${file.name} not loaded`, lines: [String(error)] }
      nav.go('session')
    }
  }

  return { report, pending, openFile, confirmPending: () => pending.value && load(pending.value) }
}
