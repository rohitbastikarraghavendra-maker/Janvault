import type { ImportFiledRequestInput, RecordResponseInput, RTIRequest } from '../types/rti';
import type { ResponseApiClient } from './api';
import { httpApi, requestJson } from './httpApi';

/** The response engine service on the FastAPI backend (/api/responses). */
export const httpResponseApi: ResponseApiClient = {
  async recordResponse(id: number, input: RecordResponseInput): Promise<RTIRequest> {
    return requestJson<RTIRequest>(`/api/responses/${id}`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async importFiledRequest(input: ImportFiledRequestInput): Promise<RTIRequest> {
    const req = await requestJson<RTIRequest>('/api/responses/import', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    await httpApi.setActiveRequest(req.id);
    return req;
  },
};
