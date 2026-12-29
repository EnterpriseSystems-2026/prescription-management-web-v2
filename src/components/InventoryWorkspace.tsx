"use client";

import { useState } from "react";
import { api, ApiError, InventoryBatchesDto } from "@/lib/api";

interface Props {
  contextVersion: number;
  permittedStores: string[];
}

const MEDICINES = ["M101", "M102", "M103", "M104", "M105"];

export function InventoryWorkspace({ contextVersion, permittedStores }: Props) {
  const [storeId, setStoreId] = useState(permittedStores[0] ?? "A");
  const [medicineId, setMedicineId] = useState("M101");
  const [data, setData] = useState<InventoryBatchesDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleInspect(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.getInventory(contextVersion, storeId, medicineId);
      setData(res);
    } catch (err) {
      setData(null);
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Inventory lookup failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {error && (
        <div className="alert alert-danger" role="alert" data-testid="inventory-error">
          {error}
        </div>
      )}

      <div className="card">
        <h2>06 · Store Inventory &amp; Batch Expiry</h2>
        <form onSubmit={handleInspect} className="grid-3">
          <div className="field">
            <label htmlFor="inv-store">Store</label>
            <select id="inv-store" data-testid="inv-store-select" value={storeId} onChange={(e) => setStoreId(e.target.value)}>
              {permittedStores.map((s) => (
                <option key={s} value={s}>
                  Store {s}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="inv-med">Medicine</label>
            <select id="inv-med" data-testid="inv-med-select" value={medicineId} onChange={(e) => setMedicineId(e.target.value)}>
              {MEDICINES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="row" style={{ alignItems: "flex-end", paddingBottom: 12 }}>
            <button type="submit" className="btn btn-primary" disabled={busy} data-testid="inv-submit">
              Inspect Batches
            </button>
          </div>
        </form>
      </div>

      {data && (
        <div className="card" data-testid="inventory-results">
          <div className="grid-3" style={{ marginBottom: 16 }}>
            <div className="kpi">
              <div className="kpi-label">Physical Units</div>
              <div className="kpi-value" data-testid="inv-physical-units">
                {data.physicalUnits}
              </div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Usable Units</div>
              <div className="kpi-value" data-testid="inv-usable-units">
                {data.summary.usableUnits}
              </div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Availability</div>
              <div className="kpi-value" data-testid="inv-availability">
                {data.summary.availability}
              </div>
            </div>
          </div>

          {data.summary.warningText && (
            <div className="alert alert-warn" data-testid="inv-warning">
              {data.summary.warningText}
            </div>
          )}

          {data.batches.length === 0 ? (
            <p>No batches recorded at Store {data.summary.storeId} for {data.summary.medicineId}.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Batch ID</th>
                  <th>Lot Code</th>
                  <th>Expires On</th>
                  <th>On Hand</th>
                  <th>Usable</th>
                </tr>
              </thead>
              <tbody>
                {data.batches.map((b) => (
                  <tr key={b.batchId}>
                    <td>{b.batchId}</td>
                    <td>{b.lotCode}</td>
                    <td>{b.expiresOn}</td>
                    <td>{b.onHand}</td>
                    <td>
                      {b.usableUnits === 0 && b.onHand > 0 ? (
                        <span className="badge badge-danger">Expired (0)</span>
                      ) : (
                        b.usableUnits
                      )}
                    </td>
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
