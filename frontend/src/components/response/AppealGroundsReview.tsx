import type { AppealGround } from '../../types/rti';

interface Props {
  grounds: AppealGround[];
  selectedIds: string[];
  onToggle: (id: string) => void;
}

/**
 * Item 10: every proposed ground is shown with its evidence and the provision it rests
 * on, and the citizen decides whether to include it. Nothing is asserted automatically.
 */
export function AppealGroundsReview({ grounds, selectedIds, onToggle }: Props) {
  return (
    <ul className="space-y-2.5">
      {grounds.map((ground) => {
        const checked = selectedIds.includes(ground.id);
        const inputId = `ground-${ground.id}`;
        return (
          <li
            key={ground.id}
            className={
              checked
                ? 'rounded-lg border border-primary-300 dark:border-primary-700 bg-primary-50/60 dark:bg-primary-950/30 p-3.5'
                : 'rounded-lg border border-slate-200 dark:border-slate-800 p-3.5'
            }
          >
            <div className="flex items-start gap-3">
              <input
                id={inputId}
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(ground.id)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary-700"
              />
              <div className="min-w-0 space-y-1.5">
                <label htmlFor={inputId} className="block text-sm font-bold text-slate-900 dark:text-slate-100 cursor-pointer">
                  {ground.itemIndex ? `Point ${ground.itemIndex}: ` : ''}
                  {ground.title}
                  {!ground.suggested && (
                    <span className="ml-2 align-middle text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      Your judgement needed
                    </span>
                  )}
                </label>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{ground.explanation}</p>
                {ground.question && (
                  <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    <span className="font-semibold">You asked: </span>
                    {ground.question}
                  </p>
                )}
                {ground.itemIndex !== undefined && (
                  <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    <span className="font-semibold">Reply: </span>
                    {ground.responseExcerpt ?? 'This point does not appear in the reply.'}
                  </p>
                )}
                <p className="text-[11px] font-semibold text-primary-800 dark:text-primary-300">
                  {ground.provision}, RTI Act 2005
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
