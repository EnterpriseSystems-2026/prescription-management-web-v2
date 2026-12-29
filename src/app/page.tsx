"use client";

import { useMemo, useState } from "react";
import { api, ApiError, GrantDto, SessionDto, StaffRole } from "@/lib/api";
import { CounterWorkspace } from "@/components/CounterWorkspace";
import { InventoryWorkspace } from "@/components/InventoryWorkspace";
import { ReportsWorkspace } from "@/components/ReportsWorkspace";
import { AuditWorkspace } from "@/components/AuditWorkspace";

type TabId = "counter" | "inventory" | "reports" | "audit";

export default function HomePage() {
  const [username, setUsername] = useState("s001.example");
  const [password, setPassword] = useState("Password123!");
  const [session, setSession] = useState<SessionDto | null>(null);
  const [selectedGrantIds, setSelectedGrantIds] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>("counter");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeGrants = useMemo<GrantDto[]>(() => {
    if (!session) return [];
    const activeSet = new Set(session.active);
    return session.grants.filter((g) => activeSet.has(g.grantId));
  }, [session]);

  const activeRole: StaffRole | null = activeGrants.length > 0 ? activeGrants[0].role : null;

  const activeStoreIds = useMemo(() => {
    if (activeRole === "administrator") return ["A", "B"];
    return activeGrants
      .map((g) => g.storeId)
      .filter((s): s is string => s !== null);
  }, [activeGrants, activeRole]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const s = await api.login(username.trim(), password);
      setSession(s);
      setSelectedGrantIds(s.grants.length === 1 ? [s.grants[0].grantId] : []);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  function toggleGrant(grant: GrantDto) {
    if (grant.role === "manager") {
      setSelectedGrantIds((prev) => {
        const onlySameRole = prev.filter((id) => session?.grants.find((g) => g.grantId === id)?.role === "manager");
        return onlySameRole.includes(grant.grantId)
          ? onlySameRole.filter((id) => id !== grant.grantId)
          : [...onlySameRole, grant.grantId];
      });
    } else {
      setSelectedGrantIds([grant.grantId]);
    }
  }

  async function handleSelectWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (!session || selectedGrantIds.length === 0) return;
    setError(null);
    setBusy(true);
    try {
      const updated = await api.chooseWorkspace(session.contextVersion, selectedGrantIds);
      setSession(updated);
      const chosenRole = updated.grants.find((g) => updated.active.includes(g.grantId))?.role;
      if (chosenRole === "counter") setActiveTab("counter");
      else if (chosenRole === "inventory") setActiveTab("inventory");
      else if (chosenRole === "manager") setActiveTab("reports");
      else if (chosenRole === "administrator") setActiveTab("audit");
    } catch (err) {
      setError(err instanceof ApiError ? `${err.problem.code}: ${err.problem.title}` : "Workspace selection failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await api.logout();
    } catch {
      // Lock screen locally even on unconfirmed logout
    } finally {
      setSession(null);
      setSelectedGrantIds([]);
      setError(null);
      setBusy(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-brand">
          <span>Drugs 4U · Prescription Management</span>
          {activeRole && (
            <span className="badge badge-role" data-testid="active-context-badge">
              {activeRole} {activeRole === "administrator" ? "· Organisation" : `· Store ${activeStoreIds.join(", ")}`}
            </span>
          )}
        </div>
        {session && (
          <div className="row">
            <span data-testid="staff-display-name">
              {session.displayName} ({session.staffId})
            </span>
            <button type="button" className="btn btn-secondary" onClick={handleLogout} disabled={busy} data-testid="logout-btn">
              Sign Out
            </button>
          </div>
        )}
      </header>

      <main className="container">
        {error && (
          <div className="alert alert-danger" role="alert" data-testid="global-error">
            {error}
          </div>
        )}

        {/* Unauthenticated Sign-In */}
        {!session && (
          <div className="card" style={{ maxWidth: 460, margin: "48px auto" }}>
            <h1>Staff Sign-In</h1>
            <p style={{ color: "var(--text-muted)", marginTop: 0 }}>
              Staff authentication only. No guest or customer login is permitted.
            </p>
            <form onSubmit={handleLogin}>
              <div className="field">
                <label htmlFor="login-username">Staff Username</label>
                <input
                  id="login-username"
                  data-testid="login-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  data-testid="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={busy} data-testid="login-submit">
                Sign In
              </button>
            </form>
          </div>
        )}

        {/* Workspace Selection */}
        {session && !activeRole && (
          <div className="card" style={{ maxWidth: 620, margin: "32px auto" }} data-testid="workspace-selector">
            <h2>Select Active Workspace</h2>
            {session.grants.length === 0 ? (
              <div className="alert alert-warn" data-testid="no-grants-banner">
                No active store assignments or organisation grants are assigned to this account.
              </div>
            ) : (
              <form onSubmit={handleSelectWorkspace}>
                {session.grants.map((grant) => (
                  <label
                    key={grant.grantId}
                    className="row"
                    style={{
                      padding: 12,
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      marginBottom: 10,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type={grant.role === "manager" ? "checkbox" : "radio"}
                      name="workspace-grant"
                      data-testid={`grant-${grant.grantId}`}
                      checked={selectedGrantIds.includes(grant.grantId)}
                      onChange={() => toggleGrant(grant)}
                    />
                    <strong>{grant.role.toUpperCase()}</strong>
                    <span>{grant.storeId ? `Store ${grant.storeId}` : "Organisation-wide"}</span>
                    <span className="badge badge-muted">{grant.grantId}</span>
                  </label>
                ))}
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || selectedGrantIds.length === 0}
                  data-testid="workspace-confirm-btn"
                >
                  Enter Workspace
                </button>
              </form>
            )}
          </div>
        )}

        {/* Active Role Workspaces */}
        {session && activeRole && (
          <>
            <nav className="tabs" aria-label="Workspace Navigation">
              {activeRole === "counter" && (
                <button
                  type="button"
                  className={`tab ${activeTab === "counter" ? "tab-active" : ""}`}
                  onClick={() => setActiveTab("counter")}
                  data-testid="tab-counter"
                >
                  Counter Supply
                </button>
              )}
              {(activeRole === "inventory" || activeRole === "manager" || activeRole === "administrator") && (
                <button
                  type="button"
                  className={`tab ${activeTab === "inventory" ? "tab-active" : ""}`}
                  onClick={() => setActiveTab("inventory")}
                  data-testid="tab-inventory"
                >
                  Inventory &amp; Batches
                </button>
              )}
              {(activeRole === "manager" || activeRole === "administrator") && (
                <button
                  type="button"
                  className={`tab ${activeTab === "reports" ? "tab-active" : ""}`}
                  onClick={() => setActiveTab("reports")}
                  data-testid="tab-reports"
                >
                  Reports
                </button>
              )}
              {activeRole === "administrator" && (
                <button
                  type="button"
                  className={`tab ${activeTab === "audit" ? "tab-active" : ""}`}
                  onClick={() => setActiveTab("audit")}
                  data-testid="tab-audit"
                >
                  Audit Log
                </button>
              )}
            </nav>

            {activeTab === "counter" && activeRole === "counter" && (
              <CounterWorkspace contextVersion={session.contextVersion} storeId={activeStoreIds[0]} />
            )}
            {activeTab === "inventory" && activeRole !== "counter" && (
              <InventoryWorkspace contextVersion={session.contextVersion} permittedStores={activeStoreIds} />
            )}
            {activeTab === "reports" && (activeRole === "manager" || activeRole === "administrator") && (
              <ReportsWorkspace contextVersion={session.contextVersion} permittedStores={activeStoreIds} />
            )}
            {activeTab === "audit" && activeRole === "administrator" && (
              <AuditWorkspace contextVersion={session.contextVersion} />
            )}
          </>
        )}
      </main>
    </>
  );
}
