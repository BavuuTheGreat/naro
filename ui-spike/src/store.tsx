import { createContext, useContext, useState, type ReactNode } from 'react'
import { auditSeed } from './mock/data'
import type { AuditEntry } from './mock/types'

type Mark = 'flagged' | 'resolved'
interface S { audit: AuditEntry[]; marks: Record<string, Mark>; act: (objectId: string, action: string, mark: Mark, purpose: string) => void }
const Ctx = createContext<S>(null!)
export function Store({ children }: { children: ReactNode }) {
  const [audit, setAudit] = useState<AuditEntry[]>(auditSeed)
  const [marks, setMarks] = useState<Record<string, Mark>>({ 'SHP-1003': 'flagged', 'SHP-1011': 'resolved' })
  const act: S['act'] = (objectId, action, mark, purpose) => {
    setAudit(a => [{ id: a.length + 1, who: 'demo.user', action, objectId, purpose, at: new Date().toISOString() }, ...a])
    setMarks(m => ({ ...m, [objectId]: mark }))
  }
  return <Ctx.Provider value={{ audit, marks, act }}>{children}</Ctx.Provider>
}
export const useStore = () => useContext(Ctx)
