"use client";

import { useState } from "react";
import { api, ApiError, AuditPageDto } from "@/lib/api";

interface Props {
  contextVersion: number;
}

export function AuditWorkspace({ contextVersion }: Props) {
  const now = new Date();
  const defaultStart = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 19) + "Z";
  const defaultEnd = new Date(now.getTime() + 60 * 60 * 1000).toISOString().slice(0, 19) + "Z";

  const [start, setStart] = useState(defaultStart);
  const [end, setEnd] = useState(defaultEnd);
  const [action, setAction] = useState("");
  const [page, setPage] = useState<AuditPageDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleQuery(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.getAuditEvents(contextVersion, {
        start,
        end,
        action: action.trim() || undefined,
      });
      setPage(res);
    } catch (err) {
      setPage(null);
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Audit query failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {error && (
        <div className="alert alert-danger" role="alert" data-testid="audit-error">
          {error}
        </div>
      )}

      <div className="card">
        <h2>Administrator Oversight · Append-Only Audit Log</h2>
        <form onSubmit={handleQuery} className="grid-3">
          <div className="field">
            <label htmlFor="audit-start">Start (UTC ISO)</label>
            <input id="audit-start" data-testid="audit-start" value={start} onChange={(e) => setStart(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="audit-end">End (UTC ISO, max 31 days)</label>
            <input id="audit-end" data-testid="audit-end" value={end} onChange={(e) => setEnd(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="audit-action">Action Filter (optional)</label>
            <input id="audit-action" data-testid="audit-action" value={action} onChange={(e) => setAction(e.target.value)} />
          </div>
          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={busy} data-testid="audit-submit">
              Review Audit Events
            </button>
          </div>
        </form>
      </div>

      {page && (
        <div className="card" data-testid="audit-results">
          <p>
            Total matching events: <strong data-testid="audit-total">{page.totalRows}</strong>
          </p>
          <table>
            <thead>
              <tr>
                <th>Time (UTC)</th>
                <th>Actor</th>
                <th>Role</th>
                <th>Action</th>
                <th>Outcome</th>
                <th>Reason</th>
                <th>Target</th>
              </tr>
            </thead>
            <tbody>
              {page.events.map((ev) => (
                <tr key={ev.eventId}>
                  <td>{ev.atUtc}</td>
                  <td>{ev.actorStaffId ?? "anonymous"}</td>
                  <td>{ev.role ?? "—"}</td>
                  <td>{ev.action}</td>
                  <td>
                    <span className={`badge ${ev.outcome === "allowed" ? "badge-ok" : "badge-danger"}`}>
                      {ev.outcome}
                    </span>
                  </td>
                  <td>{ev.reason}</td>
                  <td>{ev.targetRef ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
