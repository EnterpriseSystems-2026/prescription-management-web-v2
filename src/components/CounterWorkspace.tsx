"use client";

import { useState } from "react";
import {
  api,
  ApiError,
  AvailabilityDto,
  CustomerProfileDto,
  MedicationHistoryDto,
  PrescriptionRequestDto,
  ReceiptDto,
  VerificationStatusDto,
} from "@/lib/api";

interface Props {
  contextVersion: number;
  storeId: string;
}

const MEDICINES = ["M101", "M102", "M103", "M104", "M105"];

export function CounterWorkspace({ contextVersion, storeId }: Props) {
  const [customerId, setCustomerId] = useState("C001");
  const [customerName, setCustomerName] = useState("Alex Example");
  const [birthDate, setBirthDate] = useState("2000-01-15");

  const [request, setRequest] = useState<PrescriptionRequestDto | null>(null);
  const [profile, setProfile] = useState<CustomerProfileDto | null>(null);
  const [history, setHistory] = useState<MedicationHistoryDto | null>(null);
  const [availability, setAvailability] = useState<AvailabilityDto | null>(null);
  const [receipt, setReceipt] = useState<ReceiptDto | null>(null);

  const [medicineId, setMedicineId] = useState("M101");
  const [units, setUnits] = useState("1");

  const [recoveryId, setRecoveryId] = useState("");
  const [recoveryResult, setRecoveryResult] = useState<PrescriptionRequestDto | VerificationStatusDto | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function clearEncounterState() {
    setRequest(null);
    setProfile(null);
    setHistory(null);
    setAvailability(null);
    setReceipt(null);
  }

  async function handleMatchCustomer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    clearEncounterState();

    try {
      const opened = await api.openRequest(contextVersion, customerId.trim(), customerName, birthDate);
      setRequest(opened);
      const [cust, hist] = await Promise.all([
        api.getCustomer(contextVersion, opened.customerId, opened.requestId),
        api.getMedicationHistory(contextVersion, opened.customerId, opened.requestId),
      ]);
      setProfile(cust);
      setHistory(hist);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Customer lookup failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckAvailability() {
    setError(null);
    setBusy(true);
    try {
      const avail = await api.getAvailability(contextVersion, storeId, medicineId);
      setAvailability(avail);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Availability lookup failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitLine(e: React.FormEvent) {
    e.preventDefault();
    if (!request) return;
    const parsedUnits = Number.parseInt(units, 10);
    if (!Number.isInteger(parsedUnits) || parsedUnits < 1) {
      setError("Enter a positive whole number");
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const updated = await api.editRequest(contextVersion, request.requestId, request.revision, medicineId, parsedUnits);
      setRequest(updated);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Could not save line");
    } finally {
      setBusy(false);
    }
  }

  async function handleProductDob(outcome: "pass" | "fail" | "unavailable") {
    if (!request) return;
    setError(null);
    setBusy(true);
    try {
      const updated = await api.verifyProductDob(contextVersion, request.requestId, request.revision, outcome);
      setRequest(updated);
      if (updated.state === "refused") {
        setProfile(null);
        setHistory(null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Verification failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleRecheckCustomer() {
    if (!request) return;
    setError(null);
    setBusy(true);
    try {
      const updated = await api.recheckCustomer(contextVersion, request.requestId, request.revision, customerName, birthDate);
      setRequest(updated);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Customer recheck failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    if (!request) return;
    setError(null);
    setBusy(true);
    try {
      const confirmed = await api.confirmRequest(contextVersion, request.requestId, request.revision);
      setReceipt(confirmed);
      setRequest({ ...request, state: "completed", next: "receipt", receipt: confirmed });
      const hist = await api.getMedicationHistory(contextVersion, request.customerId, request.requestId);
      setHistory(hist);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Confirmation failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!request) return;
    setError(null);
    setBusy(true);
    try {
      const cancelled = await api.cancelRequest(contextVersion, request.requestId, request.revision);
      setRequest(cancelled);
      setProfile(null);
      setHistory(null);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Cancellation failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleRecover(e: React.FormEvent) {
    e.preventDefault();
    if (!recoveryId.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const res = await api.getRequest(contextVersion, recoveryId.trim());
      setRecoveryResult(res);
    } catch (err) {
      setRecoveryResult(null);
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Recovery lookup failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {error && (
        <div className="alert alert-danger" role="alert" data-testid="counter-error">
          {error}
        </div>
      )}

      {/* 01 · Customer Lookup */}
      <div className="card">
        <h2>01 · Customer Verification (Store {storeId})</h2>
        <form onSubmit={handleMatchCustomer} className="grid-3">
          <div className="field">
            <label htmlFor="customer-id">Customer ID</label>
            <input
              id="customer-id"
              data-testid="lookup-customer-id"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="customer-name">Full Name</label>
            <input
              id="customer-name"
              data-testid="lookup-customer-name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="customer-dob">Date of Birth</label>
            <input
              id="customer-dob"
              data-testid="lookup-customer-dob"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              required
            />
          </div>
          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={busy} data-testid="lookup-submit">
              Match Customer &amp; Open Draft
            </button>
            <button type="button" className="btn btn-secondary" onClick={clearEncounterState} disabled={busy}>
              Clear Customer
            </button>
          </div>
        </form>
      </div>

      {/* 02 · Verified Profile & Medication History */}
      {profile && (
        <div className="grid-2">
          <div className="card" data-testid="customer-profile-card">
            <h2>02 · Verified Customer Profile</h2>
            <p>
              <strong>{profile.name}</strong> ({profile.customerId}) · Age <strong>{profile.age}</strong> · DOB{" "}
              {profile.birthDate}
            </p>
            <p>{profile.address}</p>
            <div className="row" style={{ marginBottom: 10 }}>
              <span className="badge badge-ok">Allergies: {profile.allergies.status}</span>
              <span>{profile.allergies.entries.join(", ") || "None recorded"}</span>
            </div>
            <div className="row">
              <span className="badge badge-ok">Conditions: {profile.conditions.status}</span>
              <span>{profile.conditions.entries.join(", ") || "None recorded"}</span>
            </div>
          </div>

          <div className="card" data-testid="medication-history-card">
            <h2>Medication History ({history?.status ?? "unknown"})</h2>
            {history && history.entries.length > 0 ? (
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Medicine</th>
                    <th>Source</th>
                    <th>Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {history.entries.map((entry) => (
                    <tr key={`${entry.source}-${entry.reference}`}>
                      <td>{entry.takenOn ?? "Unknown"}</td>
                      <td>{entry.medicineName}</td>
                      <td>{entry.source}</td>
                      <td>{entry.reference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p>No medication history entries recorded.</p>
            )}
          </div>
        </div>
      )}

      {/* 03 · Supply Request & Stock Availability */}
      {request && (
        <div className="card" data-testid="request-workflow-card">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>
              03 · Request {request.requestId} (Rev {request.revision})
            </h2>
            <div className="row">
              <span className="badge badge-role" data-testid="request-state">
                State: {request.state}
              </span>
              <span className="badge badge-muted" data-testid="request-next">
                Next: {request.next}
              </span>
            </div>
          </div>

          {request.state !== "completed" && request.state !== "refused" && request.state !== "cancelled" && (
            <form onSubmit={handleSubmitLine} className="grid-3">
              <div className="field">
                <label htmlFor="medicine-select">Medicine</label>
                <select
                  id="medicine-select"
                  data-testid="medicine-select"
                  value={medicineId}
                  onChange={(e) => setMedicineId(e.target.value)}
                >
                  {MEDICINES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="units-input">Units</label>
                <input
                  id="units-input"
                  data-testid="units-input"
                  type="number"
                  min={1}
                  value={units}
                  onChange={(e) => setUnits(e.target.value)}
                />
              </div>
              <div className="row" style={{ alignItems: "flex-end", paddingBottom: 12 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleCheckAvailability}
                  disabled={busy}
                  data-testid="check-availability-btn"
                >
                  Check Availability
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy} data-testid="save-line-btn">
                  Save Line
                </button>
              </div>
            </form>
          )}

          {availability && (
            <div
              className={`alert ${availability.lowStock ? "alert-warn" : "alert-ok"}`}
              data-testid="availability-banner"
            >
              <strong>{availability.medicineName}</strong> ({availability.medicineId}) at Store {availability.storeId}:{" "}
              <strong>{availability.usableUnits} usable units</strong> ({availability.availability}) · DOB check:{" "}
              <strong>{availability.dobCheck ? "Required" : "Not required"}</strong>
              {availability.warningText ? ` — ${availability.warningText}` : ""}
            </div>
          )}

          {request.next === "matchAgain" && (
            <div className="alert alert-warn">
              Line edited — reconfirm customer identity for revision {request.revision}.{" "}
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleRecheckCustomer}
                disabled={busy}
                data-testid="recheck-customer-btn"
              >
                Reconfirm Customer
              </button>
            </div>
          )}

          {request.state === "pendingId" && (
            <div className="alert alert-warn" data-testid="product-dob-panel">
              <p style={{ marginTop: 0 }}>
                <strong>Product DOB Check Required:</strong> Confirm date of birth evidence for {request.line?.medicineId}.
              </p>
              <div className="row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleProductDob("pass")}
                  disabled={busy}
                  data-testid="dob-pass-btn"
                >
                  Record Pass
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => handleProductDob("fail")}
                  disabled={busy}
                  data-testid="dob-fail-btn"
                >
                  Record Fail
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleProductDob("unavailable")}
                  disabled={busy}
                  data-testid="dob-unavailable-btn"
                >
                  ID Unavailable
                </button>
              </div>
            </div>
          )}

          {request.state === "ready" && (
            <div className="alert alert-ok" data-testid="confirmation-panel">
              <p style={{ marginTop: 0 }}>
                <strong>04 · Ready to Confirm:</strong> Supply {request.line?.units} × {request.line?.medicineId} to{" "}
                {request.customerId} at Store {request.storeId}.
              </p>
              <div className="row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleConfirm}
                  disabled={busy}
                  data-testid="confirm-supply-btn"
                >
                  Confirm Supply
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleCancel}
                  disabled={busy}
                  data-testid="cancel-request-btn"
                >
                  Cancel Request
                </button>
              </div>
            </div>
          )}

          {request.state === "refused" && (
            <div className="alert alert-danger" data-testid="refused-banner">
              Supply refused for {request.requestId}. Customer profile has been cleared. No stock was deducted.
            </div>
          )}

          {request.state === "cancelled" && (
            <div className="alert alert-warn" data-testid="cancelled-banner">
              Request {request.requestId} was cancelled. No stock was deducted.
            </div>
          )}
        </div>
      )}

      {/* 05 · Frozen Receipt */}
      {receipt && (
        <div className="card" data-testid="receipt-card">
          <h2>05 · Confirmed Receipt · {receipt.receiptRef}</h2>
          <p>
            Request: <strong>{receipt.requestId}</strong> (Rev {receipt.revision}) · Store {receipt.storeId} · Customer{" "}
            {receipt.customerId} · Completed {receipt.completedAt}
          </p>
          {receipt.lines.map((line) => (
            <div
              key={line.medicineId}
              className={`alert ${line.lowStock ? "alert-warn" : "alert-ok"}`}
              data-testid="receipt-line"
            >
              <strong>{line.medicineId}</strong>: {line.units} unit(s) supplied · Stock{" "}
              <strong>
                {line.usableBefore} → {line.usableAfter}
              </strong>
              {line.warningText ? ` · ${line.warningText}` : ""}
            </div>
          ))}
        </div>
      )}

      {/* 08 · Request Recovery */}
      <div className="card">
        <h3>08 · Recover Request Status or Original Receipt</h3>
        <form onSubmit={handleRecover} className="row">
          <input
            aria-label="Request ID to recover"
            data-testid="recovery-request-id"
            placeholder="e.g. REQ_..."
            value={recoveryId}
            onChange={(e) => setRecoveryId(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: 7, border: "1px solid var(--border)", minWidth: 260 }}
          />
          <button type="submit" className="btn btn-secondary" disabled={busy} data-testid="recovery-submit">
            Check Request
          </button>
        </form>
        {recoveryResult && (
          <pre
            data-testid="recovery-result"
            style={{ background: "var(--surface-muted)", padding: 12, borderRadius: 8, overflowX: "auto" }}
          >
            {JSON.stringify(recoveryResult, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
