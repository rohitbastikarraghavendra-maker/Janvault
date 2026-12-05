import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RTIProvider } from '../../context/RTIContext';
import { mockApi, toIsoDate, getEffectiveDateObj } from '../../services/mockApi';
import { mockResponseApi } from '../../services/mockResponseApi';
import { AppealReviewPage } from '../AppealReviewPage';
import { CheckReplyPage } from '../CheckReplyPage';
import { ReplyCheckPage } from '../ReplyCheckPage';
import { RequestDetailPage } from '../RequestDetailPage';
import { ROAD_APPLICATION, ROAD_RESPONSE } from '../../engine/__tests__/fixtures/responseFixtures';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

async function flushUi(ms = 30) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

function render(path: string) {
  return act(async () => {
    root.render(
      <RTIProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/filing/:id/reply" element={<ReplyCheckPage />} />
            <Route path="/filing/:id/appeal" element={<AppealReviewPage />} />
            <Route path="/filing/:id" element={<RequestDetailPage />} />
            <Route path="/check-reply" element={<CheckReplyPage />} />
            <Route path="/filing/dashboard" element={<div>Dashboard</div>} />
          </Routes>
        </MemoryRouter>
      </RTIProvider>
    );
  });
}

function findButton(text: string): HTMLButtonElement {
  const btn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(text));
  if (!btn) throw new Error(`Button containing "${text}" not found`);
  return btn;
}

function setValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

const today = () => toIsoDate(getEffectiveDateObj(0));

beforeEach(async () => {
  window.localStorage.clear();
  await mockApi.resetDemo();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe('Reply checker and appeal review', () => {
  it('analyzes a pasted reply, shows the figures, and builds the appeal from ticked grounds only', async () => {
    const filedOn = toIsoDate(new Date(Date.parse(`${today()}T00:00:00Z`) - 40 * 86400000));
    const req = await mockResponseApi.importFiledRequest({ applicationText: ROAD_APPLICATION, filedOn });

    // The application page no longer takes the reply; it links to the reply checker.
    await render(`/filing/${req.id}`);
    await flushUi();
    expect(container.querySelector('#reply-text')).toBeNull();
    expect(container.querySelector(`a[href="/filing/${req.id}/reply"]`)).not.toBeNull();
    await act(async () => root.unmount());
    root = createRoot(container);

    await render(`/filing/${req.id}/reply`);
    await flushUi();
    expect(container.textContent).toContain('Received a reply from the PIO?');

    await act(async () => {
      setValue(container.querySelector('#reply-text') as HTMLTextAreaElement, ROAD_RESPONSE);
    });
    await act(async () => {
      findButton('Analyze reply').click();
    });
    await flushUi(60);

    const text = container.textContent ?? '';
    expect(text).toContain('Was every question answered?');
    expect(text).toContain('2 of 6 points answered, 1 incomplete, 2 missing, 1 needs follow-up.');
    expect(text).toContain('Requires follow-up');
    expect(text).toContain('FINANCIAL INFORMATION IN THE REPLY');
    expect(text).toContain('₹48,00,000');
    expect(text).toContain('₹9,50,000');
    expect(text).toContain('POSSIBLE GROUNDS FOR A FIRST APPEAL');

    const appeal = () => (container.querySelector('#first-appeal-textarea') as HTMLTextAreaElement).value;
    expect(appeal()).toContain('Point 6 — Referred elsewhere instead of transferred');

    // Unticking a ground removes it from the appeal
    await act(async () => {
      (container.querySelector('#ground-referred-6') as HTMLInputElement).click();
    });
    expect(appeal()).not.toContain('Point 6 —');
    expect(appeal()).toContain('Point 3 — Requested document not provided');

    expect((await mockApi.getRequest(req.id))?.status).toBe('RESPONSE_RECEIVED');

    // Send appeal saves it and opens the appeal review.
    await act(async () => {
      findButton('Send appeal').click();
    });
    await flushUi(60);
    expect(container.textContent).toContain('Review your appeal.');
    expect(container.textContent).toContain('Ready to file');
    expect(container.textContent).toContain('Addressed to the First Appellate Authority');
    expect((await mockApi.getRequest(req.id))?.status).toBe('APPEAL_PREPARED');

    const fileButton = findButton('File first appeal');
    expect(fileButton.disabled).toBe(true);
    await act(async () => {
      (container.querySelector('input[type="checkbox"]') as HTMLInputElement).click();
    });
    await act(async () => {
      findButton('File first appeal').click();
    });
    await flushUi(60);

    expect(container.textContent).toContain('Your First Appeal is filed.');
    const stored = await mockApi.getRequest(req.id);
    expect(stored?.status).toBe('APPEAL_FILED');
    expect(container.textContent).toContain(stored!.appealFiling!.reference);
  });

  it('flags an appeal that is missing its grounds and relief', async () => {
    const filedOn = toIsoDate(new Date(Date.parse(`${today()}T00:00:00Z`) - 40 * 86400000));
    const req = await mockResponseApi.importFiledRequest({ applicationText: ROAD_APPLICATION, filedOn });
    await mockApi.saveFirstAppeal(req.id, 'Please give me the information I asked for.');

    await render(`/filing/${req.id}/appeal`);
    await flushUi(60);
    expect(container.textContent).toContain('Action needed');
    expect(container.textContent).toContain('States the grounds of appeal');
    expect(findButton('File first appeal').disabled).toBe(true);
  });

  it('explains that an unfiled request has no reply yet', async () => {
    await render('/filing/1/reply');
    await flushUi();
    expect(container.textContent).toContain('has not been filed yet');
    expect(container.querySelector('#reply-text')).toBeNull();
  });

  it('imports an application on the Check a reply page', async () => {
    await render('/check-reply');
    await flushUi();
    await act(async () => {
      setValue(container.querySelector('#application-text') as HTMLTextAreaElement, ROAD_APPLICATION);
      setValue(container.querySelector('#import-registration') as HTMLInputElement, 'MCB/R/2026/00077');
    });
    await act(async () => {
      findButton('Continue to the reply').click();
    });
    await flushUi(60);

    expect(container.textContent).toContain('MCB/R/2026/00077');
    expect(container.textContent).toContain('Received a reply from the PIO?');
  });
});
