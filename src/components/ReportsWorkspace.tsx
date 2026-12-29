"use client";

import { useState } from "react";
import { api, ApiError, PrescriptionReportDto } from "@/lib/api";

interface Props {
  contextVersion: number;
  permittedStores: string[];
}

export function ReportsWorkspace({ contextVersion, permittedStores }: Props) {
  const [selectedStores, setSelectedStores] = useState<string[]>(permittedStores);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [medicineId, setMedicineId] = useState("");
  const [report, setReport] = useState<PrescriptionReportDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toggleStore(storeId: string) {
    setSelectedStores((prev) =>
      prev.includes(storeId) ? prev.filter((s) => s !== storeId) : [...prev, storeId]
    );
  }

  async function handleRunReport(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.getReport(contextVersion, {
        storeIds: selectedStores.length > 0 ? selectedStores : undefined,
        from: from || undefined,
        to: to || undefined,
        customerId: customerId.trim() || undefined,
        medicineId: medicineId.trim() || undefined,
      });
      setReport(res);
    } catch (err) {
      setReport(null);
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Report failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {error && (
        <div className="alert alert-danger" role="alert" data-testid="report-error">
          {error}
        </div>
      )}

      <div className="card">
        <h2>07 · Completed Prescription Reports</h2>
        <form onSubmit={handleRunReport}>
          <div className="row" style={{ marginBottom: 12 }}>
            <strong>Permitted Stores:</strong>
            {permittedStores.map((s) => (
              <label key={s} className="row" style={{ gap: 6 }}>
                <input
                  type="checkbox"
                  checked={selectedStores.includes(s)}
                  onChange={() => toggleStore(s)}
                />
                Store {s}
              </label>
            ))}
          </div>
          <div className="grid-3">
            <div className="field">
              <label htmlFor="rep-from">From (Local Date)</label>
              <input id="rep-from" data-testid="report-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="rep-to">To (Local Date)</label>
              <input id="rep-to" data-testid="report-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="rep-cust">Customer ID (optional)</label>
              <input id="rep-cust" data-testid="report-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="rep-med">Medicine ID (optional)</label>
              <input id="rep-med" data-testid="report-medicine" value={medicineId} onChange={(e) => setMedicineId(e.target.value)} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy} data-testid="report-submit">
            Run Report
          </button>
        </form>
      </div>

      {report && (
        <div className="card" data-testid="report-results">
          <div className="grid-3" style={{ marginBottom: 16 }}>
            <div className="kpi">
              <div className="kpi-label">Total Prescriptions</div>
              <div className="kpi-value" data-testid="report-total-prescriptions">
                {report.totalPrescriptions}
              </div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Total Units</div>
              <div className="kpi-value" data-testid="report-total-units">
                {report.totalUnits}
              </div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Matching Rows</div>
              <div className="kpi-value" data-testid="report-total-rows">
                {report.totalRows}
              </div>
            </div>
          </div>

          {report.rows.length === 0 ? (
            <p>No completed prescriptions match the selected filters.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Receipt Ref</th>
                  <th>Completed At (UTC)</th>
                  <th>Store</th>
                  <th>Customer</th>
                  <th>Medicine</th>
                  <th>Units</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={`${r.receiptRef}-${r.medicineId}`}>
                    <td>{r.receiptRef}</td>
                    <td>{r.completedAt}</td>
                    <td>{r.storeId}</td>
                    <td>{r.customerId}</td>
                    <td>{r.medicineId}</td>
                    <td>{r.units}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
