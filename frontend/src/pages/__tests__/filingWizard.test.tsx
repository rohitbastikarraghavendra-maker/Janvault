import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RTIProvider } from '../../context/RTIContext';
import { DEMO_STORE_KEY, mockApi } from '../../services/mockApi';
import { FilingApplicantPage } from '../FilingApplicantPage';
import { FilingDocumentsPage } from '../FilingDocumentsPage';
import { FilingPaymentPage } from '../FilingPaymentPage';
import { FilingReviewPage } from '../FilingReviewPage';
import { FilingSubmitPage } from '../FilingSubmitPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

async function flushUi(ms = 25) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

function renderWizard(initialEntry: string) {
  return act(async () => {
    root.render(
      <RTIProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/filing/:id/applicant" element={<FilingApplicantPage />} />
            <Route path="/filing/:id/documents" element={<FilingDocumentsPage />} />
            <Route path="/filing/:id/payment" element={<FilingPaymentPage />} />
            <Route path="/filing/:id/review" element={<FilingReviewPage />} />
            <Route path="/filing/:id/submit" element={<FilingSubmitPage />} />
            <Route path="/filing/dashboard" element={<div>Dashboard</div>} />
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

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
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

describe('5-Step RTI Filing Wizard (/filing/:id/applicant -> submit)', () => {
  it('enforces wrong OTP (000000) rejection, advances on 123456, handles payment failure/success, and persists RTI/YYYY/NNNNN across reload', async () => {
    await renderWizard('/filing/1/applicant');
    await flushUi();

    expect(container.textContent).toContain('Applicant details');
    expect((container.querySelector('#applicant-name') as HTMLInputElement).value).toBe(
      'Demo Applicant'
    );

    await act(async () => {
      findButton('Send demo OTP').click();
    });

    const otpInput = container.querySelector('#applicant-otp') as HTMLInputElement;
    expect(otpInput).not.toBeNull();
    expect(findButton('Continue to documents').disabled).toBe(true);

    // Wrong OTP 000000 fails Verify OTP, keeps Continue disabled, and stays on /applicant
    await act(async () => {
      setInputValue(otpInput, '000000');
    });
    await act(async () => {
      findButton('Verify OTP').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Applicant details');
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('123456');
    expect(findButton('Continue to documents').disabled).toBe(true);

    // Valid OTP 123456 verifies and unlocks Continue to documents
    await act(async () => {
      setInputValue(otpInput, '123456');
    });
    await act(async () => {
      findButton('Verify OTP').click();
    });
    await flushUi();

    expect(container.textContent).toContain('OTP verified');
    expect(findButton('Continue to documents').disabled).toBe(false);

    await act(async () => {
      findButton('Continue to documents').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Supporting documents');

    // Attach and remove a simulated file
    const fileInput = container.querySelector('#supporting-file-input') as HTMLInputElement;
    const mockFile = new File(['sample annexure'], 'hospital-budget.pdf', {
      type: 'application/pdf',
    });
    Object.defineProperty(fileInput, 'files', {
      value: [mockFile],
      configurable: true,
    });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flushUi();
    expect(container.textContent).toContain('hospital-budget.pdf');

    await act(async () => {
      findButton('Remove').click();
    });
    await flushUi();
    expect(container.textContent).not.toContain('hospital-budget.pdf');

    await act(async () => {
      findButton('Continue to payment').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Application fee');
    expect(container.textContent).toContain('₹10');

    // Simulate Payment Failure displays retry banner without advancing
    await act(async () => {
      findButton('Simulate Payment Failure').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Application fee');
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'Payment simulation failed'
    );

    // Simulate Payment Success advances to /review
    await act(async () => {
      findButton('Simulate Payment Success (₹10)').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Review and confirm');
    const submitBtn = findButton('Submit RTI application');
    expect(submitBtn.disabled).toBe(true);

    const confirmCheckbox = container.querySelector(
      '#confirm-accuracy-checkbox'
    ) as HTMLInputElement;
    await act(async () => {
      confirmCheckbox.click();
    });
    expect(submitBtn.disabled).toBe(false);

    await act(async () => {
      submitBtn.click();
    });
    await flushUi();

    expect(container.textContent).toContain('Application submitted');
    const regMatch = container.textContent?.match(/RTI\/\d{4}\/\d{5}/);
    expect(regMatch).not.toBeNull();
    const regNumber = regMatch![0];

    // Verify localStorage persistence and simulated browser reload
    const rawStore = window.localStorage.getItem(DEMO_STORE_KEY);
    expect(rawStore).toContain(regNumber);

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await renderWizard('/filing/1/submit');
    await flushUi();

    expect(container.textContent).toContain(regNumber);
    expect(container.textContent).toContain('30-DAY STATUTORY DEADLINE');
  });

  it('supports BPL fee exemption (₹0 statutory fee)', async () => {
    await renderWizard('/filing/1/applicant');
    await flushUi();

    const bplCheckbox = container.querySelector(
      'input[type="checkbox"]'
    ) as HTMLInputElement;
    await act(async () => {
      bplCheckbox.click();
    });
    await act(async () => {
      findButton('Send demo OTP').click();
    });
    const otpInput = container.querySelector('#applicant-otp') as HTMLInputElement;
    await act(async () => {
      setInputValue(otpInput, '123456');
    });
    await act(async () => {
      findButton('Verify OTP').click();
    });
    await flushUi();
    await act(async () => {
      findButton('Continue to documents').click();
    });
    await flushUi();

    // BPL proof is required when claiming the exemption
    expect(container.textContent).toContain('BPL card or certificate');
    expect(findButton('Continue to payment').disabled).toBe(true);

    await act(async () => {
      findButton('Attach').click();
    });
    const fileInput = container.querySelector('#supporting-file-input') as HTMLInputElement;
    const bplFile = new File(['bpl'], 'bpl-card.pdf', { type: 'application/pdf' });
    Object.defineProperty(fileInput, 'files', { value: [bplFile], configurable: true });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flushUi();

    expect(container.textContent).toContain('bpl-card.pdf');
    expect(findButton('Continue to payment').disabled).toBe(false);

    await act(async () => {
      findButton('Continue to payment').click();
    });
    await flushUi();

    expect(container.textContent).toContain('₹0');
    expect(container.textContent).toContain('BPL exemption claimed');
  });
});
