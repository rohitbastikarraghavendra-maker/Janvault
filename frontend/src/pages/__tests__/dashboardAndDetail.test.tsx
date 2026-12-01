import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RTIProvider } from '../../context/RTIContext';
import {
  formatDemoDisplayDate,
  getEffectiveDateObj,
  mockApi,
  toIsoDate,
} from '../../services/mockApi';
import { DashboardPage } from '../DashboardPage';
import { RequestDetailPage } from '../RequestDetailPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

async function flushUi(ms = 30) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

function renderDashboard(initialEntry = '/filing/dashboard') {
  return act(async () => {
    root.render(
      <RTIProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/filing/dashboard" element={<DashboardPage />} />
            <Route path="/filing/:id" element={<RequestDetailPage />} />
            <Route
              path="/filing/:id/applicant"
              element={<div data-testid="applicant-route">Applicant Route</div>}
            />
          </Routes>
        </MemoryRouter>
      </RTIProvider>
    );
  });
}

function findButton(text: string): HTMLButtonElement {
  const btn = Array.from(container.querySelectorAll('button')).find((b) =>
    b.textContent?.includes(text)
  );
  if (!btn) {
    throw new Error(`Button containing "${text}" not found`);
  }
  return btn;
}

function setTextareaValue(textarea: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    'value'
  )?.set;
  setter?.call(textarea, value);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
}

beforeEach(async () => {
  window.localStorage.clear();
  await mockApi.resetDemo();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
});

describe('My RTIs Dashboard & Request Detail (/filing/dashboard & /filing/:id)', () => {
  it('shows 0/0/0 KPIs and 1 READY_TO_FILE Union Health item after Reset demo, opening /filing/:id/applicant on click', async () => {
    await mockApi.runThirtyDayDemo();
    await renderDashboard('/filing/dashboard');
    await flushUi();

    expect(container.querySelector('[data-testid="kpi-overdue"]')?.textContent).toBe('1');

    await act(async () => {
      findButton('Reset demo').click();
    });
    await flushUi();

    expect(container.querySelector('[data-testid="kpi-active"]')?.textContent).toBe('0');
    expect(container.querySelector('[data-testid="kpi-overdue"]')?.textContent).toBe('0');
    expect(container.querySelector('[data-testid="kpi-submitted"]')?.textContent).toBe('0');

    expect(container.textContent).toContain('READY TO FILE');
    expect(container.textContent).toContain('Ministry of Health and Family Welfare (92%)');
    expect(container.textContent).toContain('WHAT IS REAL AND WHAT IS SIMULATED');

    await act(async () => {
      findButton('Ministry of Health').click();
    });
    await flushUi();

    expect(container.querySelector('[data-testid="applicant-route"]')).not.toBeNull();
  });

  it('Run 30-day demo shifts date +31d, sets OVERDUE=1, and opens /filing/:id with overdue timeline and working First Appeal editor', async () => {
    await renderDashboard('/filing/dashboard');
    await flushUi();

    const expectedAfter31 = formatDemoDisplayDate(
      toIsoDate(getEffectiveDateObj(31))
    );

    await act(async () => {
      findButton('Run 30-day demo').click();
    });
    await flushUi();

    expect(container.textContent).toContain(expectedAfter31);
    expect(container.querySelector('[data-testid="kpi-overdue"]')?.textContent).toBe('1');
    expect(container.querySelector('[data-testid="kpi-submitted"]')?.textContent).toBe('1');
    expect(container.textContent).toContain('OVERDUE');

    // Click overdue item to open /filing/1
    await act(async () => {
      findButton('RTI/').click();
    });
    await flushUi();

    expect(container.textContent).toContain('30-DAY STATUTORY DEADLINE');
    expect(container.textContent).toContain('Overdue by 1 day(s)');
    expect(container.textContent).toContain('STATUS TIMELINE (SYNTHETIC)');
    expect(container.textContent).toContain('30-Day Statutory Deadline Expired');
    expect(container.textContent).toContain('First Appeal Draft');

    // Expand original Section 6 draft
    const details = container.querySelector('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    await act(async () => {
      (details.querySelector('summary') as HTMLElement).click();
    });
    expect(details.open).toBe(true);

    // Edit, Copy, and Save First Appeal
    const appealBox = container.querySelector(
      '#first-appeal-textarea'
    ) as HTMLTextAreaElement;
    expect(appealBox.value).toContain('Section 19(1)');

    await act(async () => {
      setTextareaValue(appealBox, `${appealBox.value}\n\nVerified in demo.`);
    });

    await act(async () => {
      findButton('Copy').click();
    });
    expect(container.textContent).toContain('Copied!');

    await act(async () => {
      findButton('Save First Appeal').click();
    });
    await flushUi();

    expect(container.textContent).toContain('First Appeal saved locally');
    expect(container.textContent).toContain('APPEAL PREPARED');
  });

  it('advances Demo Clock by +7d cleanly', async () => {
    await renderDashboard('/filing/dashboard');
    await flushUi();

    const expectedAfter7 = formatDemoDisplayDate(
      toIsoDate(getEffectiveDateObj(7))
    );

    await act(async () => {
      findButton('+7d').click();
    });
    await flushUi();

    expect(container.textContent).toContain(expectedAfter7);
  });
});
