import type {
  AppealCheckItem,
  DemoStoreState,
  InputLanguage,
  QualityCheckItem,
  RTIDocument,
  RTIRequest,
} from '../types/rti';
import type { AnalyzeOptions, RTIApiClient } from './api';

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://localhost:8000';

let selectedRequestId: number | null = null;

/** @internal Shared with httpResponseApi. */
export async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    const rawText = await res.text().catch(() => '');
    let message = res.statusText || `HTTP ${res.status}`;
    if (rawText) {
      try {
        const parsed = JSON.parse(rawText) as { detail?: string };
        message = parsed.detail || rawText;
      } catch {
        message = rawText;
      }
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export const httpApi: RTIApiClient = {
  async getStoreState(): Promise<DemoStoreState> {
    const requests = await this.listRequests();
    const maxId = requests.reduce((acc, r) => Math.max(acc, r.id), 0);
    const activeValid =
      selectedRequestId !== null &&
      requests.some((r) => r.id === selectedRequestId);
    return {
      demoDateOffsetDays: 0,
      nextId: maxId + 1,
      activeRequestId: activeValid ? selectedRequestId : (requests[0]?.id ?? null),
      requests,
    };
  },

  async listRequests(): Promise<RTIRequest[]> {
    return requestJson<RTIRequest[]>('/api/rti');
  },

  async getRequest(id: number): Promise<RTIRequest | null> {
    const res = await fetch(`${API_BASE}/api/rti/${id}`, {
      headers: { 'Content-Type': 'application/json' },
    });
    if (res.status === 404) {
      return null;
    }
    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new Error(text || `HTTP ${res.status}`);
    }
    return (await res.json()) as RTIRequest;
  },

  async setActiveRequest(id: number | null): Promise<void> {
    selectedRequestId = id;
  },

  async analyzeQuestion(
    rawQuestion: string,
    existingRequestId?: number,
    options?: AnalyzeOptions
  ): Promise<RTIRequest> {
    const req = await requestJson<RTIRequest>('/api/rti/analyze', {
      method: 'POST',
      body: JSON.stringify({
        raw_question: rawQuestion,
        existing_request_id: existingRequestId,
        input_language: options?.inputLanguage,
      }),
    });
    selectedRequestId = req.id;
    return req;
  },

  async selectAuthority(id: number, authorityId: string): Promise<RTIRequest> {
    return this.generateDraft(id, { authorityId });
  },

  async generateDraft(
    id: number,
    options?: { authorityId?: string; regenerate?: boolean }
  ): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/rti/${id}/draft`, {
      method: 'POST',
      body: JSON.stringify({
        authority_id: options?.authorityId,
        regenerate: options?.regenerate ?? false,
      }),
    });
  },

  async updateDraftText(id: number, draftText: string): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/rti/${id}/draft`, {
      method: 'PUT',
      body: JSON.stringify({ draftText }),
    });
  },

  async translateDraft(id: number, language: InputLanguage): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/rti/${id}/draft/translate`, {
      method: 'POST',
      body: JSON.stringify({ language }),
    });
  },

  async validateDraft(id: number, draftText?: string): Promise<QualityCheckItem[]> {
    return requestJson<QualityCheckItem[]>(`/api/rti/${id}/validate`, {
      method: 'POST',
      body: JSON.stringify({ draftText }),
    });
  },

  async markReadyToFile(id: number): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/rti/${id}/ready`, {
      method: 'POST',
    });
  },

  async saveApplicant(
    id: number,
    payload: {
      name: string;
      email: string;
      mobile: string;
      otp: string;
      isBplExempt?: boolean;
    }
  ): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/rti/${id}/applicant`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async addDocument(
    id: number,
    doc: Omit<RTIDocument, 'id' | 'uploadedAt'>
  ): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/rti/${id}/documents`, {
      method: 'POST',
      body: JSON.stringify(doc),
    });
  },

  async removeDocument(id: number, docId: string): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/rti/${id}/documents/${docId}`, {
      method: 'DELETE',
    });
  },

  async processPayment(
    id: number,
    simulateResult: 'SUCCESS' | 'FAILED'
  ): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/rti/${id}/payment`, {
      method: 'POST',
      body: JSON.stringify({ simulateResult }),
    });
  },

  async submitRequest(id: number, confirmed: boolean): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/rti/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ confirmed }),
    });
  },

  async saveFirstAppeal(id: number, firstAppealDraft: string): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/rti/${id}/appeal`, {
      method: 'POST',
      body: JSON.stringify({ firstAppealDraft }),
    });
  },

  async checkFirstAppeal(id: number, appealText?: string): Promise<AppealCheckItem[]> {
    return requestJson<AppealCheckItem[]>(`/api/rti/${id}/appeal/check`, {
      method: 'POST',
      body: JSON.stringify({ appealText: appealText ?? null }),
    });
  },

  async fileFirstAppeal(id: number, confirmed: boolean): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/rti/${id}/appeal/file`, {
      method: 'POST',
      body: JSON.stringify({ confirmed }),
    });
  },

  async advanceDemoClock(_days: number): Promise<DemoStoreState> {
    return this.getStoreState();
  },

  async runThirtyDayDemo(): Promise<DemoStoreState> {
    return this.getStoreState();
  },

  async resetDemo(): Promise<DemoStoreState> {
    return this.getStoreState();
  },
};
