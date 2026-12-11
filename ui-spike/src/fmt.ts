export const tn = (n: number) => `${n.toLocaleString('en-US', { maximumFractionDigits: 1 })} t`
export const usd = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
export const dt = (s: string) => s.slice(0, 16).replace('T', ' ')
export const MISMATCH_LABEL: Record<string, string> = { weight_drift: 'Weight drift >2%', wrong_goods: 'Wrong declared goods', no_lot: 'No exchange lot', agv_skipped: 'AGV checkpoint skipped', payment: 'Payment missing/underpriced' }
