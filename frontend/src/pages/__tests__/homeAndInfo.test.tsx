import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WalkthroughWidget } from '../../components/WalkthroughWidget';
import { RTIProvider } from '../../context/RTIContext';
import { HelpPage } from '../HelpPage';
import { HomePage } from '../HomePage';
import { HowItWorksPage } from '../HowItWorksPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  window.localStorage.clear();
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

describe('WalkthroughWidget', () => {
  it('toggles pause on card click and steps across all 8 stages via Prev/Next without toggling pause', async () => {
    await act(async () => {
      root.render(<WalkthroughWidget />);
    });

    const card = container.querySelector('[role="region"]') as HTMLElement;
    expect(card.textContent).toContain('1 / 8');
    expect(card.textContent).toContain('ASK');
    expect(card.textContent).toContain('Click to pause');

    await act(async () => {
      card.click();
    });
    expect(card.textContent).toContain('Paused');

    const nextBtn = container.querySelector('button[aria-label="Next stage"]') as HTMLButtonElement;
    const expectedHeaders = [
      '2 / 8',
      '3 / 8',
      '4 / 8',
      '5 / 8',
      '6 / 8',
      '7 / 8',
      '8 / 8',
      '1 / 8',
    ];
    for (const label of expectedHeaders) {
      await act(async () => {
        nextBtn.click();
      });
      expect(card.textContent).toContain(label);
      expect(card.textContent).toContain('Paused');
    }

    const prevBtn = container.querySelector('button[aria-label="Previous stage"]') as HTMLButtonElement;
    await act(async () => {
      prevBtn.click();
    });
    expect(card.textContent).toContain('8 / 8');
    expect(card.textContent).toContain('FOLLOW UP');
  });
});

describe('HomePage, HowItWorksPage & HelpPage', () => {
  it('fills textarea on all 4 example buttons, enables Continue, and navigates to /suitability on Ctrl+Enter', async () => {
    await act(async () => {
      root.render(
        <RTIProvider>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/suitability" element={<div data-testid="suitability-route">Suitability Route</div>} />
            </Routes>
          </MemoryRouter>
        </RTIProvider>
      );
    });

    const textarea = container.querySelector('#rti-question-input') as HTMLTextAreaElement;
    const continueBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Continue')
    ) as HTMLButtonElement;
    expect(continueBtn.disabled).toBe(true);

    const exampleLabels = [
      'Union health spending',
      'Medical device procurement',
      'Karnataka hospital spending',
      'Broken streetlights',
    ];
    for (const label of exampleLabels) {
      const btn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(label)
      ) as HTMLButtonElement;
      expect(btn).toBeDefined();
      await act(async () => {
        btn.click();
      });
      expect(textarea.value.length).toBeGreaterThan(20);
      expect(continueBtn.disabled).toBe(false);
    }

    // Native <details> accordion toggles cleanly
    const details = container.querySelector('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    const summary = details.querySelector('summary') as HTMLElement;
    await act(async () => {
      summary.click();
    });
    expect(details.open).toBe(true);

    // Ctrl + Enter submits and navigates to /suitability
    await act(async () => {
      textarea.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true })
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(container.querySelector('[data-testid="suitability-route"]')).not.toBeNull();
  });

  it('renders HowItWorksPage (Steps 01-05) and navigates to HelpPage (5 FAQs)', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/how-it-works']}>
          <Routes>
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/help" element={<HelpPage />} />
          </Routes>
        </MemoryRouter>
      );
    });
    expect(container.textContent).toContain('How it works');
    expect(container.textContent).toContain('STEP 01');
    expect(container.textContent).toContain('STEP 05');

    const helpLink = Array.from(container.querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Read Help')
    ) as HTMLAnchorElement;
    expect(helpLink).toBeDefined();

    await act(async () => {
      helpLink.click();
    });
    expect(container.textContent).toContain('Help');
    expect(container.textContent).toContain('RTI BASICS');
    expect(container.textContent).toContain('DEMO SIMULATION');
  });
});
