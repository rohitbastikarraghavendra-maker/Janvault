import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  type AnalyzeOptions,
  formatDemoDisplayDate,
  getEffectiveDateObj,
  responseApi,
  rtiApi,
  toIsoDate,
} from '../services/api';
import type {
  AppealCheckItem,
  DemoStoreState,
  ImportFiledRequestInput,
  InputLanguage,
  RecordResponseInput,
  QualityCheckItem,
  RTIDocument,
  RTIRequest,
} from '../types/rti';

interface RTIContextValue {
  store: DemoStoreState;
  requests: RTIRequest[];
  activeRequest: RTIRequest | null;
  effectiveDateIso: string;
  effectiveDateLabel: string;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  refreshState: () => Promise<void>;
  setActiveRequest: (id: number | null) => Promise<void>;
  analyzeQuestion: (
    rawQuestion: string,
    existingRequestId?: number,
    options?: AnalyzeOptions
  ) => Promise<RTIRequest>;
  selectAuthority: (id: number, authorityId: string) => Promise<RTIRequest>;
  generateDraft: (
    id: number,
    options?: { authorityId?: string; regenerate?: boolean }
  ) => Promise<RTIRequest>;
  updateDraftText: (id: number, draftText: string) => Promise<RTIRequest>;
  translateDraft: (id: number, language: InputLanguage) => Promise<RTIRequest>;
  validateDraft: (id: number, draftText?: string) => Promise<QualityCheckItem[]>;
  markReadyToFile: (id: number) => Promise<RTIRequest>;
  saveApplicant: (
    id: number,
    payload: {
      name: string;
      email: string;
      mobile: string;
      otp: string;
      isBplExempt?: boolean;
    }
  ) => Promise<RTIRequest>;
  addDocument: (
    id: number,
    doc: Omit<RTIDocument, 'id' | 'uploadedAt'>
  ) => Promise<RTIRequest>;
  removeDocument: (id: number, docId: string) => Promise<RTIRequest>;
  processPayment: (
    id: number,
    simulateResult: 'SUCCESS' | 'FAILED'
  ) => Promise<RTIRequest>;
  submitRequest: (id: number, confirmed: boolean) => Promise<RTIRequest>;
  saveFirstAppeal: (id: number, firstAppealDraft: string) => Promise<RTIRequest>;
  recordResponse: (id: number, input: RecordResponseInput) => Promise<RTIRequest>;
  importFiledRequest: (input: ImportFiledRequestInput) => Promise<RTIRequest>;
  checkFirstAppeal: (id: number, appealText?: string) => Promise<AppealCheckItem[]>;
  fileFirstAppeal: (id: number, confirmed: boolean) => Promise<RTIRequest>;
  advanceDemoClock: (days: number) => Promise<DemoStoreState>;
  runThirtyDayDemo: () => Promise<DemoStoreState>;
  resetDemo: () => Promise<DemoStoreState>;
}

const RTIContext = createContext<RTIContextValue | undefined>(undefined);

const EMPTY_STORE: DemoStoreState = {
  demoDateOffsetDays: 0,
  nextId: 1,
  activeRequestId: null,
  requests: [],
};

export function RTIProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<DemoStoreState>(EMPTY_STORE);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const refreshState = useCallback(async () => {
    try {
      const next = await rtiApi.getStoreState();
      setStore(next);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load RTI state.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    rtiApi
      .getStoreState()
      .then((next) => {
        if (!active) return;
        setStore(next);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load RTI state.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const setActiveRequest = useCallback(
    async (id: number | null) => {
      await rtiApi.setActiveRequest(id);
      await refreshState();
    },
    [refreshState]
  );

  const analyzeQuestion = useCallback(
    async (rawQuestion: string, existingRequestId?: number, options?: AnalyzeOptions) => {
      const req = await rtiApi.analyzeQuestion(rawQuestion, existingRequestId, options);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const selectAuthority = useCallback(
    async (id: number, authorityId: string) => {
      const req = await rtiApi.selectAuthority(id, authorityId);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const generateDraft = useCallback(
    async (id: number, options?: { authorityId?: string; regenerate?: boolean }) => {
      const req = await rtiApi.generateDraft(id, options);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const updateDraftText = useCallback(
    async (id: number, draftText: string) => {
      const req = await rtiApi.updateDraftText(id, draftText);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const translateDraft = useCallback(
    async (id: number, language: InputLanguage) => {
      const req = await rtiApi.translateDraft(id, language);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const validateDraft = useCallback(
    async (id: number, draftText?: string) => {
      const checks = await rtiApi.validateDraft(id, draftText);
      await refreshState();
      return checks;
    },
    [refreshState]
  );

  const markReadyToFile = useCallback(
    async (id: number) => {
      const req = await rtiApi.markReadyToFile(id);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const saveApplicant = useCallback(
    async (
      id: number,
      payload: {
        name: string;
        email: string;
        mobile: string;
        otp: string;
        isBplExempt?: boolean;
      }
    ) => {
      const req = await rtiApi.saveApplicant(id, payload);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const addDocument = useCallback(
    async (id: number, doc: Omit<RTIDocument, 'id' | 'uploadedAt'>) => {
      const req = await rtiApi.addDocument(id, doc);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const removeDocument = useCallback(
    async (id: number, docId: string) => {
      const req = await rtiApi.removeDocument(id, docId);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const processPayment = useCallback(
    async (id: number, simulateResult: 'SUCCESS' | 'FAILED') => {
      const req = await rtiApi.processPayment(id, simulateResult);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const submitRequest = useCallback(
    async (id: number, confirmed: boolean) => {
      const req = await rtiApi.submitRequest(id, confirmed);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const saveFirstAppeal = useCallback(
    async (id: number, firstAppealDraft: string) => {
      const req = await rtiApi.saveFirstAppeal(id, firstAppealDraft);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const recordResponse = useCallback(
    async (id: number, input: RecordResponseInput) => {
      const req = await responseApi.recordResponse(id, input);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const importFiledRequest = useCallback(
    async (input: ImportFiledRequestInput) => {
      const req = await responseApi.importFiledRequest(input);
      await rtiApi.setActiveRequest(req.id);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const checkFirstAppeal = useCallback(
    (id: number, appealText?: string) => rtiApi.checkFirstAppeal(id, appealText),
    []
  );

  const fileFirstAppeal = useCallback(
    async (id: number, confirmed: boolean) => {
      const req = await rtiApi.fileFirstAppeal(id, confirmed);
      await refreshState();
      return req;
    },
    [refreshState]
  );

  const advanceDemoClock = useCallback(async (days: number) => {
    const next = await rtiApi.advanceDemoClock(days);
    setStore(next);
    return next;
  }, []);

  const runThirtyDayDemo = useCallback(async () => {
    const next = await rtiApi.runThirtyDayDemo();
    setStore(next);
    return next;
  }, []);

  const resetDemo = useCallback(async () => {
    const next = await rtiApi.resetDemo();
    setStore(next);
    return next;
  }, []);

  const activeRequest = useMemo(() => {
    if (store.activeRequestId !== null) {
      const found = store.requests.find((r) => r.id === store.activeRequestId);
      if (found) return found;
    }
    return store.requests[0] ?? null;
  }, [store]);

  const effectiveDateIso = useMemo(
    () => toIsoDate(getEffectiveDateObj(store.demoDateOffsetDays)),
    [store.demoDateOffsetDays]
  );

  const effectiveDateLabel = useMemo(
    () => formatDemoDisplayDate(effectiveDateIso),
    [effectiveDateIso]
  );

  const value: RTIContextValue = {
    store,
    requests: store.requests,
    activeRequest,
    effectiveDateIso,
    effectiveDateLabel,
    loading,
    error,
    clearError,
    refreshState,
    setActiveRequest,
    analyzeQuestion,
    selectAuthority,
    generateDraft,
    updateDraftText,
    translateDraft,
    validateDraft,
    markReadyToFile,
    saveApplicant,
    addDocument,
    removeDocument,
    processPayment,
    submitRequest,
    saveFirstAppeal,
    recordResponse,
    importFiledRequest,
    checkFirstAppeal,
    fileFirstAppeal,
    advanceDemoClock,
    runThirtyDayDemo,
    resetDemo,
  };

  return <RTIContext.Provider value={value}>{children}</RTIContext.Provider>;
}

export function useRTI(): RTIContextValue {
  const ctx = useContext(RTIContext);
  if (!ctx) {
    throw new Error('useRTI must be used within an RTIProvider');
  }
  return ctx;
}
