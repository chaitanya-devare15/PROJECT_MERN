import {
  AccountProfile,
  AuditLogEntry,
  CategoryItem,
  CollegeItem,
  CompletionRecord,
  InAppNotification,
  InteractionRequest,
  Listing,
  ModerationReport,
  StudentPrivacy,
} from '../types/reloop';

const TOKEN_STORAGE_KEY = 'reloop_jwt_v1';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly errors?: Array<{ field: string; message: string }>
  ) {
    super(message);
  }
}

async function requestJson<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const token = options.token !== undefined ? options.token : getStoredToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const res = await fetch(`/api/v1${path}`, {
    method: options.method || 'GET',
    headers,
    body,
  });

  const rawText = await res.text();
  type ApiEnvelope = {
    success?: boolean;
    data?: T;
    message?: string;
    code?: string;
    errors?: Array<{ field: string; message: string }>;
  };
  let payload: ApiEnvelope | null = null;

  if (rawText) {
    try {
      payload = JSON.parse(rawText) as ApiEnvelope;
    } catch {
      payload = null;
    }
  }

  const parsed = payload as ApiEnvelope | null;
  if (!res.ok || !parsed?.success) {
    throw new ApiError(
      res.status,
      parsed?.code || 'API_ERROR',
      parsed?.message ||
        (res.status >= 500
          ? 'Backend API is unreachable. Ensure the backend server is running.'
          : `Request failed with status ${res.status}.`),
      parsed?.errors
    );
  }

  return parsed.data as T;
}

export const apiClient = {
  auth: {
    register: (body: {
      name: string;
      email: string;
      password: string;
      college: string;
      department: string;
      hostel: string;
    }) =>
      requestJson<{
        token: string;
        user: AccountProfile;
        verificationHint?: string;
      }>('/auth/register', { method: 'POST', body, token: null }),

    login: (body: { email: string; password: string }) =>
      requestJson<{ token: string; user: AccountProfile }>('/auth/login', {
        method: 'POST',
        body,
        token: null,
      }),

    logout: () =>
      requestJson<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' }),

    verify: (otp: string) =>
      requestJson<{ user: AccountProfile }>('/auth/verify', {
        method: 'POST',
        body: { otp },
      }),

    resendOtp: () =>
      requestJson<{ sent: boolean; expiresInSeconds: number; verificationHint?: string }>(
        '/auth/resend-otp',
        { method: 'POST' }
      ),

    demoSwitch: (accountId: string | null) =>
      requestJson<{ token: string | null; user: AccountProfile | null }>(
        '/auth/demo-switch',
        { method: 'POST', body: { accountId }, token: null }
      ),
  },

  colleges: {
    list: () => requestJson<{ colleges: CollegeItem[] }>('/colleges'),
    requestSupport: (institutionName: string, email?: string) =>
      requestJson('/colleges/requests', {
        method: 'POST',
        body: { institutionName, email },
      }),
  },

  categories: {
    list: (includeInactive = false) =>
      requestJson<{ categories: CategoryItem[] }>(
        `/categories?includeInactive=${includeInactive ? 'true' : 'false'}`
      ),
  },

  users: {
    me: () => requestJson<{ user: AccountProfile }>('/users/me'),
    updateMe: (updates: {
      name?: string;
      department?: string;
      hostel?: string;
      privacy?: StudentPrivacy;
    }) =>
      requestJson<{ user: AccountProfile }>('/users/me', {
        method: 'PATCH',
        body: updates,
      }),
  },

  uploads: {
    image: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return requestJson<{ url: string; mimeType: string; sizeBytes: number }>(
        '/uploads/images',
        { method: 'POST', body: formData }
      );
    },
  },

  listings: {
    list: (params: { mine?: boolean; availability?: 'active' | 'all' } = {}) => {
      const qs = new URLSearchParams();
      if (params.mine) qs.set('mine', 'true');
      if (params.availability) qs.set('availability', params.availability);
      qs.set('limit', '100');
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return requestJson<{
        listings: Listing[];
        policy: { preModerationEnabled: boolean };
      }>(`/listings${suffix}`);
    },
    create: (body: Record<string, unknown>) =>
      requestJson<{ listing: Listing }>('/listings', { method: 'POST', body }),
    update: (id: string, body: Record<string, unknown>) =>
      requestJson<{ listing: Listing }>(`/listings/${id}`, {
        method: 'PATCH',
        body,
      }),
    publishDraft: (id: string) =>
      requestJson<{ listing: Listing }>(`/listings/${id}/publish`, {
        method: 'POST',
      }),
    remove: (id: string) =>
      requestJson<{ listing: Listing }>(`/listings/${id}`, { method: 'DELETE' }),
  },

  saved: {
    list: () => requestJson<{ savedIds: string[]; listings: Listing[] }>('/saved'),
    save: (listingId: string) =>
      requestJson<{ saved: boolean; savedIds: string[] }>(`/saved/${listingId}`, {
        method: 'POST',
      }),
    unsave: (listingId: string) =>
      requestJson<{ saved: boolean; savedIds: string[] }>(`/saved/${listingId}`, {
        method: 'DELETE',
      }),
  },

  requests: {
    list: () =>
      requestJson<{
        requests: Array<InteractionRequest & { peer?: AccountProfile }>;
      }>('/requests'),
    submit: (
      listingId: string,
      body: {
        offeredItem: string;
        message: string;
        proposedTime: string;
        handoverSpot: string;
      }
    ) =>
      requestJson<{ request: InteractionRequest }>(
        `/listings/${listingId}/requests`,
        { method: 'POST', body }
      ),
    accept: (id: string) =>
      requestJson<{ request: InteractionRequest; listing: Listing }>(
        `/requests/${id}/accept`,
        { method: 'POST' }
      ),
    reject: (id: string) =>
      requestJson<{ request: InteractionRequest }>(`/requests/${id}/reject`, {
        method: 'POST',
      }),
    cancel: (id: string) =>
      requestJson<{ request: InteractionRequest; listing: Listing }>(
        `/requests/${id}/cancel`,
        { method: 'POST' }
      ),
    confirm: (id: string) =>
      requestJson<{
        request: InteractionRequest;
        listing: Listing;
        completed: boolean;
        completionRecord?: CompletionRecord;
      }>(`/requests/${id}/confirm`, { method: 'POST' }),
  },

  notifications: {
    list: () =>
      requestJson<{ notifications: InAppNotification[]; unreadCount: number }>(
        '/notifications'
      ),
    markRead: (id: string) =>
      requestJson<{ notification: InAppNotification }>(
        `/notifications/${id}/read`,
        { method: 'PATCH' }
      ),
    markAllRead: () =>
      requestJson<{ updatedCount: number }>('/notifications/read-all', {
        method: 'POST',
      }),
  },

  reports: {
    submit: (body: { listingId: string; reason: string; details?: string }) =>
      requestJson<{ report: ModerationReport }>('/reports', {
        method: 'POST',
        body,
      }),
    listMine: () =>
      requestJson<{ reports: ModerationReport[] }>('/reports/mine'),
  },

  admin: {
    overview: () =>
      requestJson<{
        preModerationEnabled: boolean;
        completions: CompletionRecord[];
      }>('/admin/overview'),
    togglePolicy: (preModerationEnabled: boolean) =>
      requestJson<{ preModerationEnabled: boolean }>('/admin/policy', {
        method: 'PATCH',
        body: { preModerationEnabled },
      }),
    listings: () => requestJson<{ listings: Listing[] }>('/admin/listings'),
    moderateListing: (
      id: string,
      decision: 'Active' | 'Rejected' | 'Removed',
      reason: string
    ) =>
      requestJson<{ listing: Listing }>(`/admin/listings/${id}/moderate`, {
        method: 'POST',
        body: { decision, reason },
      }),
    reports: () => requestJson<{ reports: ModerationReport[] }>('/admin/reports'),
    resolveReport: (
      id: string,
      status: 'Resolved' | 'Dismissed',
      note: string
    ) =>
      requestJson<{ report: ModerationReport }>(`/admin/reports/${id}/resolve`, {
        method: 'POST',
        body: { status, note },
      }),
    users: (revealEmail = false) =>
      requestJson<{ users: AccountProfile[] }>(
        `/admin/users?revealEmail=${revealEmail ? 'true' : 'false'}`
      ),
    updateUserStatus: (
      id: string,
      status: 'Verified' | 'Suspended',
      reason: string
    ) =>
      requestJson<{ user: AccountProfile }>(`/admin/users/${id}/status`, {
        method: 'POST',
        body: { status, reason },
      }),
    addCategory: (name: string) =>
      requestJson<{ category: CategoryItem }>('/admin/categories', {
        method: 'POST',
        body: { name },
      }),
    toggleCategory: (id: string) =>
      requestJson<{ category: CategoryItem }>(
        `/admin/categories/${id}/toggle`,
        { method: 'PATCH' }
      ),
    auditLogs: () =>
      requestJson<{ auditLogs: AuditLogEntry[] }>('/admin/audit-logs?limit=100'),
  },
};
