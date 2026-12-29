export type StaffRole = "counter" | "inventory" | "manager" | "administrator";

export interface GrantDto {
  grantId: string;
  role: StaffRole;
  storeId: string | null;
}

export interface SessionDto {
  staffId: string;
  displayName: string;
  contextVersion: number;
  grants: GrantDto[];
  active: string[];
  expiresAt: string;
}

export interface ReviewSectionDto {
  reviewedAt: string | null;
  status: "unknown" | "reviewedEmpty" | "recorded";
  entries: string[];
}

export interface CustomerProfileDto {
  customerId: string;
  name: string;
  birthDate: string;
  address: string;
  age: number;
  active: boolean;
  allergies: ReviewSectionDto;
  conditions: ReviewSectionDto;
}

export interface HistoryEntryDto {
  source: "prior" | "completed";
  reference: string;
  medicineName: string;
  takenOn: string | null;
}

export interface MedicationHistoryDto {
  reviewedAt: string | null;
  status: "unknown" | "reviewedEmpty" | "recorded";
  entries: HistoryEntryDto[];
}

export interface AvailabilityDto {
  storeId: string;
  medicineId: string;
  medicineName: string;
  usableUnits: number;
  lowStock: boolean;
  warningText: string | null;
  businessDate: string;
  dobCheck: boolean;
  availability: "available" | "expiredOnly" | "outOfStock";
}

export interface BatchDto {
  batchId: string;
  lotCode: string;
  expiresOn: string;
  onHand: number;
  usableUnits: number;
}

export interface InventoryBatchesDto {
  summary: AvailabilityDto;
  physicalUnits: number;
  batches: BatchDto[];
}

export interface LineDto {
  medicineId: string;
  units: number;
}

export interface ReceiptLineDto {
  medicineId: string;
  units: number;
  usableBefore: number;
  usableAfter: number;
  lowStock: boolean;
  warningText: string | null;
}

export interface ReceiptDto {
  receiptRef: string;
  requestId: string;
  revision: number;
  customerId: string;
  storeId: string;
  completedAt: string;
  lines: ReceiptLineDto[];
}

export interface PrescriptionRequestDto {
  requestId: string;
  customerId: string;
  storeId: string;
  revision: number;
  state: "draft" | "pendingId" | "ready" | "refused" | "cancelled" | "completed";
  line: LineDto | null;
  next: "selectItem" | "matchAgain" | "productDob" | "confirm" | "stop" | "receipt";
  receipt: ReceiptDto | null;
}

export interface VerificationStatusDto {
  requestId: string;
  revision: number;
  state: "draft" | "pendingId" | "ready" | "refused" | "cancelled";
  productOutcome: "pass" | "fail" | "unavailable" | null;
}

export interface ReportRowDto {
  receiptRef: string;
  completedAt: string;
  storeId: string;
  customerId: string;
  medicineId: string;
  units: number;
}

export interface PrescriptionReportDto {
  filters: {
    storeIds: string[];
    from: string | null;
    to: string | null;
    customerId: string | null;
    medicineId: string | null;
  };
  totalPrescriptions: number;
  totalUnits: number;
  totalRows: number;
  page: number;
  pageSize: number;
  rows: ReportRowDto[];
}

export interface AuditEventDto {
  eventId: string;
  atUtc: string;
  actorStaffId: string | null;
  role: StaffRole | null;
  storeIds: string[];
  action: string;
  outcome: "allowed" | "denied" | "failed";
  reason: string;
  targetRef: string | null;
  correlationId: string;
}

export interface AuditPageDto {
  page: number;
  pageSize: number;
  totalRows: number;
  events: AuditEventDto[];
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  code: string;
  correlationId: string;
  field?: string;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly problem: ProblemDetails,
    public readonly retryAfter?: number
  ) {
    super(`${problem.code}: ${problem.title}`);
  }
}

let cachedCsrfToken: string | null = null;

export async function ensureCsrfToken(forceRefresh = false): Promise<string> {
  if (cachedCsrfToken && !forceRefresh) {
    return cachedCsrfToken;
  }
  const res = await fetch("/api/v1/session/csrf", {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error("Failed to obtain CSRF token");
  }
  const data = (await res.json()) as { token: string };
  cachedCsrfToken = data.token;
  return cachedCsrfToken;
}

export function clearCsrfCache() {
  cachedCsrfToken = null;
}

async function requestJson<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH";
    body?: unknown;
    contextVersion?: number;
    requestId?: string;
    requireCsrf?: boolean;
  } = {}
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (options.contextVersion !== undefined) {
    headers["X-Context-Version"] = String(options.contextVersion);
  }
  if (options.requestId) {
    headers["X-Request-Id"] = options.requestId;
  }
  if (options.requireCsrf || method !== "GET") {
    const token = await ensureCsrfToken();
    headers["X-CSRF-Token"] = token;
  }
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`/api/v1${path}`, {
    method,
    credentials: "include",
    cache: "no-store",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  const parsed = text ? JSON.parse(text) : undefined;

  if (!res.ok) {
    const retryAfterHeader = res.headers.get("retry-after");
    const retryAfter = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : undefined;
    const problem: ProblemDetails = parsed ?? {
      type: "urn:drugs4u:problem:unavailable",
      title: "Request failed",
      status: res.status,
      code: "unavailable",
      correlationId: "CLIENT",
    };
    throw new ApiError(res.status, problem, retryAfter);
  }

  return parsed as T;
}

export const api = {
  login: async (username: string, password: string) => {
    await ensureCsrfToken(true);
    return requestJson<SessionDto>("/session", {
      method: "POST",
      body: { username, password },
      requireCsrf: true,
    });
  },
  getSession: () => requestJson<SessionDto>("/session"),
  chooseWorkspace: (contextVersion: number, grantIds: string[]) =>
    requestJson<SessionDto>("/session/workspace", {
      method: "PUT",
      contextVersion,
      body: { grantIds },
      requireCsrf: true,
    }),
  logout: async () => {
    await requestJson<void>("/session/logout", { method: "POST", requireCsrf: true });
    clearCsrfCache();
  },
  openRequest: (contextVersion: number, customerId: string, name: string, birthDate: string) =>
    requestJson<PrescriptionRequestDto>("/prescriptions", {
      method: "POST",
      contextVersion,
      body: { customerId, name, birthDate },
      requireCsrf: true,
    }),
  getCustomer: (contextVersion: number, customerId: string, requestId: string) =>
    requestJson<CustomerProfileDto>(`/customers/${encodeURIComponent(customerId)}`, {
      contextVersion,
      requestId,
    }),
  getMedicationHistory: (contextVersion: number, customerId: string, requestId: string) =>
    requestJson<MedicationHistoryDto>(`/customers/${encodeURIComponent(customerId)}/medication-history`, {
      contextVersion,
      requestId,
    }),
  getAvailability: (contextVersion: number, storeId: string, medicineId: string) =>
    requestJson<AvailabilityDto>(
      `/stores/${encodeURIComponent(storeId)}/availability?medicineId=${encodeURIComponent(medicineId)}`,
      { contextVersion }
    ),
  getInventory: (contextVersion: number, storeId: string, medicineId: string) =>
    requestJson<InventoryBatchesDto>(
      `/stores/${encodeURIComponent(storeId)}/inventory?medicineId=${encodeURIComponent(medicineId)}`,
      { contextVersion }
    ),
  getRequest: (contextVersion: number, requestId: string) =>
    requestJson<PrescriptionRequestDto | VerificationStatusDto>(
      `/prescriptions/${encodeURIComponent(requestId)}`,
      { contextVersion }
    ),
  editRequest: (contextVersion: number, requestId: string, expectedRevision: number, medicineId: string, units: number) =>
    requestJson<PrescriptionRequestDto>(`/prescriptions/${encodeURIComponent(requestId)}`, {
      method: "PATCH",
      contextVersion,
      body: { expectedRevision, medicineId, units },
      requireCsrf: true,
    }),
  verifyProductDob: (contextVersion: number, requestId: string, expectedRevision: number, outcome: "pass" | "fail" | "unavailable") =>
    requestJson<PrescriptionRequestDto>(`/prescriptions/${encodeURIComponent(requestId)}/verifications`, {
      method: "POST",
      contextVersion,
      body: { expectedRevision, type: "productDob", outcome },
      requireCsrf: true,
    }),
  recheckCustomer: (contextVersion: number, requestId: string, expectedRevision: number, name: string, birthDate: string) =>
    requestJson<PrescriptionRequestDto>(`/prescriptions/${encodeURIComponent(requestId)}/verifications`, {
      method: "POST",
      contextVersion,
      body: { expectedRevision, type: "customerMatch", name, birthDate },
      requireCsrf: true,
    }),
  confirmRequest: (contextVersion: number, requestId: string, expectedRevision: number) =>
    requestJson<ReceiptDto>(`/prescriptions/${encodeURIComponent(requestId)}/confirm`, {
      method: "POST",
      contextVersion,
      body: { expectedRevision },
      requireCsrf: true,
    }),
  cancelRequest: (contextVersion: number, requestId: string, expectedRevision: number) =>
    requestJson<PrescriptionRequestDto>(`/prescriptions/${encodeURIComponent(requestId)}/cancel`, {
      method: "POST",
      contextVersion,
      body: { expectedRevision },
      requireCsrf: true,
    }),
  getReport: (
    contextVersion: number,
    params: { storeIds?: string[]; from?: string; to?: string; customerId?: string; medicineId?: string; page?: number; pageSize?: number }
  ) => {
    const qs = new URLSearchParams();
    for (const s of params.storeIds ?? []) qs.append("storeId", s);
    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);
    if (params.customerId) qs.set("customerId", params.customerId);
    if (params.medicineId) qs.set("medicineId", params.medicineId);
    if (params.page) qs.set("page", String(params.page));
    if (params.pageSize) qs.set("pageSize", String(params.pageSize));
    const query = qs.toString();
    return requestJson<PrescriptionReportDto>(`/reports/prescriptions${query ? `?${query}` : ""}`, {
      contextVersion,
    });
  },
  getAuditEvents: (
    contextVersion: number,
    params: { start: string; end: string; action?: string; page?: number; pageSize?: number }
  ) => {
    const qs = new URLSearchParams({ start: params.start, end: params.end });
    if (params.action) qs.set("action", params.action);
    if (params.page) qs.set("page", String(params.page));
    if (params.pageSize) qs.set("pageSize", String(params.pageSize));
    return requestJson<AuditPageDto>(`/audit-events?${qs.toString()}`, { contextVersion });
  },
};
