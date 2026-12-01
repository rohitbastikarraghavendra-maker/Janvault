import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RTIProvider } from '../../context/RTIContext';
import { DEMO_STORE_KEY, mockApi } from '../../services/mockApi';
import { AuthorityPage } from '../AuthorityPage';
import { DraftPage } from '../DraftPage';
import { HomePage } from '../HomePage';
import { QualityCheckPage } from '../QualityCheckPage';
import { ReadyToFilePage } from '../ReadyToFilePage';
import { SuitabilityPage } from '../SuitabilityPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

async function flushUi(ms = 25) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

function renderFlow(initialEntry = '/') {
  return act(async () => {
    root.render(
      <RTIProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/suitability" element={<SuitabilityPage />} />
            <Route path="/authority" element={<AuthorityPage />} />
            <Route path="/draft" element={<DraftPage />} />
            <Route path="/quality-check" element={<QualityCheckPage />} />
            <Route path="/ready-to-file" element={<ReadyToFilePage />} />
            <Route
              path="/filing/:id/applicant"
              element={<div data-testid="applicant-step">Applicant Wizard</div>}
            />
          </Routes>
        </MemoryRouter>
      </RTIProvider>
    );
  });
}

function setNativeTextareaValue(textarea: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    'value'
  )?.set;
  setter?.call(textarea, value);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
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

describe('Pre-Filing Intelligence Flow (/suitability -> /ready-to-file)', () => {
  it('Example 1: Union health spending -> MoHFW 92% -> Ready to file -> /filing/:id/applicant', async () => {
    await renderFlow('/');
    await flushUi();

    await act(async () => {
      findButton('Union health spending').click();
    });
    await act(async () => {
      findButton('Continue').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Is an RTI the right route?');
    expect(container.textContent).toContain('Yes — this can be answered through RTI.');

    await act(async () => {
      findButton('Continue to authority').click();
    });
    await flushUi();

    expect(container.textContent).toContain('92% MATCH · HIGH CONFIDENCE');
    expect(container.textContent).toContain('Ministry of Health and Family Welfare');
    expect(container.textContent).toContain('No close alternative authorities');

    await act(async () => {
      findButton('Use this authority').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Prepare your RTI request.');
    await act(async () => {
      findButton('Copy').click();
    });
    expect(container.textContent).toContain('Copied!');

    await act(async () => {
      findButton('Run quality checks').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Ready to file');
    const continueFilingBtn = findButton('Continue to filing');
    expect(continueFilingBtn.disabled).toBe(false);

    await act(async () => {
      continueFilingBtn.click();
    });
    await flushUi();

    expect(container.textContent).toContain('AUTHORITY');
    expect(container.textContent).toContain('JURISDICTION');
    expect(container.textContent).toContain('SUBJECT');

    await act(async () => {
      findButton('Start filing wizard').click();
    });
    await flushUi();

    expect(container.querySelector('[data-testid="applicant-step"]')).not.toBeNull();
  });

  it('Example 2: Medical device procurement triggers interactive clarifying question on /authority', async () => {
    await renderFlow('/');
    await flushUi();

    await act(async () => {
      findButton('Medical device procurement').click();
    });
    await act(async () => {
      findButton('Continue').click();
    });
    await flushUi();

    await act(async () => {
      findButton('Continue to authority').click();
    });
    await flushUi();

    expect(container.textContent).toContain('OTHER POSSIBLE AUTHORITIES');
    expect(container.textContent).toContain('primary record set');
    expect(container.textContent).toContain('Central Drugs Standard Control Organisation');

    // Switch via clarifying question option to CDSCO
    const cdscoOption = findButton('Central Drugs Standard Control Organisation');
    await act(async () => {
      cdscoOption.click();
    });
    await flushUi();

    const heading = container.querySelector('h2');
    expect(heading?.textContent).toContain('Central Drugs Standard Control Organisation');
  });

  it('Example 3: Karnataka hospital spending routes to Karnataka State jurisdiction', async () => {
    await renderFlow('/');
    await flushUi();

    await act(async () => {
      findButton('Karnataka hospital spending').click();
    });
    await act(async () => {
      findButton('Continue').click();
    });
    await flushUi();

    expect(container.textContent).toContain('State (Karnataka)');

    await act(async () => {
      findButton('Continue to authority').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Karnataka Department of Health and Family Welfare');
  });

  it('Example 4: Hindi streetlights shows Grievance warning + CPGRAMS link and 1-click Reframe as RTI', async () => {
    await renderFlow('/');
    await flushUi();

    await act(async () => {
      findButton('Broken streetlights').click();
    });
    await act(async () => {
      findButton('Continue').click();
    });
    await flushUi();

    expect(container.textContent).toContain('GRIEVANCE REDIRECT');
    expect(container.textContent).toContain('https://pgportal.gov.in/');
    expect(findButton('Continue to authority').disabled).toBe(true);

    await act(async () => {
      findButton('Reframe as RTI').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Yes — this can be answered through RTI.');
    expect(findButton('Continue to authority').disabled).toBe(false);
  });

  it('Negative test: pasting >3,000 chars on /draft fails check #5 on /quality-check and blocks filing until shortened', async () => {
    await renderFlow('/draft');
    await flushUi();

    const textarea = container.querySelector('#rti-draft-textarea') as HTMLTextAreaElement;
    const originalDraft = textarea.value;
    const oversizedDraft = `${originalDraft}\n${'X'.repeat(3001)}`;

    await act(async () => {
      setNativeTextareaValue(textarea, oversizedDraft);
    });
    expect(container.textContent).toContain(`${oversizedDraft.length} / 3,000 characters`);

    await act(async () => {
      findButton('Run quality checks').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Action needed');
    expect(container.textContent).toContain('Within the 3,000-character limit');
    expect(container.textContent).toContain('FAILED');
    expect(findButton('Continue to filing').disabled).toBe(true);

    // Go back to draft and shorten back to valid length
    await act(async () => {
      const editLink = Array.from(container.querySelectorAll('a')).find((a) =>
        a.textContent?.includes('Edit draft')
      ) as HTMLAnchorElement;
      editLink.click();
    });
    await flushUi();

    const textareaAgain = container.querySelector('#rti-draft-textarea') as HTMLTextAreaElement;
    await act(async () => {
      setNativeTextareaValue(textareaAgain, originalDraft);
    });
    await act(async () => {
      findButton('Run quality checks').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Ready to file');
    expect(findButton('Continue to filing').disabled).toBe(false);
  });

  it('Regenerate updates the draft text and appending random text fails checks until regenerated', async () => {
    await renderFlow('/draft');
    await flushUi();

    const textarea = container.querySelector('#rti-draft-textarea') as HTMLTextAreaElement;
    const initialDraft = textarea.value;

    // Manipulate generated text with random non-RTI text
    await act(async () => {
      setNativeTextareaValue(textarea, `${initialDraft}\nSome random information blah.`);
    });

    await act(async () => {
      findButton('Run quality checks').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Action needed');
    expect(findButton('Continue to filing').disabled).toBe(true);

    // Go back to /draft and click Regenerate to restore a distinct, valid Section 6 draft
    await act(async () => {
      const editLink = Array.from(container.querySelectorAll('a')).find((a) =>
        a.textContent?.includes('Edit draft')
      ) as HTMLAnchorElement;
      editLink.click();
    });
    await flushUi();

    await act(async () => {
      findButton('Regenerate').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Regenerated!');
    const updatedTextarea = container.querySelector('#rti-draft-textarea') as HTMLTextAreaElement;
    expect(updatedTextarea.value).not.toBe(initialDraft);
    expect(updatedTextarea.value).not.toContain('Some random information blah');

    await act(async () => {
      findButton('Run quality checks').click();
    });
    await flushUi();

    expect(container.textContent).toContain('Ready to file');
    expect(findButton('Continue to filing').disabled).toBe(false);
  });

  it('rejects random chatter on /suitability and disables Continue to authority', async () => {
    await renderFlow('/');
    await flushUi();

    const textarea = container.querySelector('#rti-question-input') as HTMLTextAreaElement;
    await act(async () => {
      setNativeTextareaValue(textarea, 'hahaha you fool');
    });
    await act(async () => {
      findButton('Continue').click();
    });
    await flushUi();

    expect(container.textContent).toContain('CLARIFICATION NEEDED');
    expect(container.textContent).toContain('This does not look like a valid RTI information request.');
    expect(findButton('Continue to authority').disabled).toBe(true);
  });

  it('Route guard: redirects to Home when no pre-filing draft exists', async () => {
    // Submit the seed request so zero DRAFT/READY_TO_FILE requests exist
    await mockApi.runThirtyDayDemo();
    expect(window.localStorage.getItem(DEMO_STORE_KEY)).not.toBeNull();

    await renderFlow('/authority');
    await flushUi();

    expect(container.textContent).toContain('What information do you need?');
  });
});
