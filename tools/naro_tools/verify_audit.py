"""Independent audit-chain verifier: recomputes every hash in Python (does not call naro_audit_*)."""
import argparse
import hashlib
import json
import sys
from datetime import timezone

import psycopg

GENESIS = bytes(32)
_ROWS = (
    "SELECT a.seq, a.at, a.user_id, a.action, a.purpose, a.case_id, a.object_type, a.result_count, a.query_hash, "
    "a.flagged, a.detail::text, a.prev_hash, a.hash, "
    "coalesce((SELECT array_agg(s.subject) FROM audit_subjects s WHERE s.seq = a.seq), '{}') "
    "FROM audit_log a ORDER BY a.seq"
)  # detail::text = Postgres' own jsonb rendering; re-serialising JSON in Python would not match


def iso(at) -> str:
    return at.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def canonical(r) -> str:
    seq, at, user, action, purpose, case, otype, count, qh, flagged, detail, _, _, subjects = r
    return "|".join([str(seq), iso(at), user, action, purpose or "", case or "", otype or "", str(count), qh or "",
                     "true" if flagged else "false", detail or "", ",".join(sorted(subjects, key=lambda s: s.encode()))])


def chain(conn):
    """Yield (row, ok) in seq order; ok=False means this row breaks the chain (checking continues from it)."""
    prev, prev_seq = GENESIS, None
    for r in conn.execute(_ROWS):
        good = (bytes(r[11]) == prev and (prev_seq is None or r[0] > prev_seq)
                and bytes(r[12]) == hashlib.sha256(prev + canonical(r).encode()).digest())
        yield r, good
        prev, prev_seq = bytes(r[12]), r[0]


def verify(conn):
    """Return (entries, head_row or None, first_bad_seq or None)."""
    n, head = 0, None
    for r, good in chain(conn):
        if not good:
            return n, head, r[0]
        n, head = n + 1, r
    return n, head, None


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="naro-verify-audit")
    ap.add_argument("--pg", required=True)
    ap.add_argument("--anchor", help="write {seq, hash, at} of the chain head to this file")
    ap.add_argument("--check-anchor", help="BROKEN if this earlier anchor no longer matches the chain")
    a = ap.parse_args(argv)
    with psycopg.connect(a.pg) as conn:
        n, head, bad = verify(conn)
        if bad is None and a.check_anchor:
            with open(a.check_anchor) as f:
                anc = json.load(f)
            row = conn.execute("SELECT hash FROM audit_log WHERE seq = %s", (anc["seq"],)).fetchone()
            if row is None or bytes(row[0]).hex() != anc["hash"]:
                bad = anc["seq"]  # row deleted or rewritten since the anchor
    if bad is not None:
        print(f"BROKEN at seq {bad}")
        return 1
    hx = bytes(head[12]).hex() if head else GENESIS.hex()
    if a.anchor:
        with open(a.anchor, "w") as f:
            json.dump({"seq": head[0] if head else 0, "hash": hx, "at": iso(head[1]) if head else None}, f)
    print(f"OK {n} head={hx}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
