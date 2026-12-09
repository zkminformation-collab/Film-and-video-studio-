import React from 'react';
import { Shield, X } from 'lucide-react';

export type LegalDocTab = 'privacy' | 'terms' | 'dmca' | 'coppa';

interface LegalPagesModalProps {
  activeTab: LegalDocTab | null;
  onSelectTab: (tab: LegalDocTab) => void;
  onClose: () => void;
  isLight?: boolean;
}

const LEGAL_COPY: Record<LegalDocTab, { title: string; subtitle: string; points: string[] }> = {
  privacy: {
    title: 'Privacy Policy / ಗೌಪ್ಯತಾ ನೀತಿ',
    subtitle: 'How ZKMAP Studio handles account, watch history, and media metadata.',
    points: [
      'Account authentication uses Firebase Auth; passwords and API keys are never exposed in client bundles.',
      'Watch history and Watchlist preferences are stored only to provide Continue Watching across sessions.',
      'We do not sell personal user data to third-party data brokers.',
    ],
  },
  terms: {
    title: 'Terms of Service / ಸೇವಾ ನಿಯಮಗಳು',
    subtitle: 'Rules for streaming content and creating media with AI Studio tools.',
    points: [
      'Users must respect applicable copyright laws when uploading reference images, audio, or video.',
      'Automated scraping, abuse of API endpoints, or unauthorized redistribution of streams is prohibited.',
      'Subscription credits and billing are processed securely through verified payment gateways.',
    ],
  },
  dmca: {
    title: 'DMCA & Copyright Policy / ಹಕ್ಕುಸ್ವಾಮ್ಯ ನೀತಿ',
    subtitle: 'Reporting unauthorized content or copyright claims.',
    points: [
      'Use the in-player Report button (Copyright / DMCA Issue) to flag any disputed title or episode.',
      'Include the title URL, ownership proof, and contact details so administrators can review and remove infringing assets promptly.',
    ],
  },
  coppa: {
    title: 'COPPA & Kids Safety / ಮಕ್ಕಳ ಸುರಕ್ಷತಾ ನೀತಿ',
    subtitle: 'Age-appropriate filtering for children under 13.',
    points: [
      'Enabling Kids Mode restricts the catalog strictly to titles marked Kids Safe (`isKids = true`).',
      'Kids Mode excludes mature themes and restricts unverified behavioral tracking.',
      'Parents and guardians can report any misclassified kids title directly from the player.',
    ],
  },
};

export const LegalPagesModal: React.FC<LegalPagesModalProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  isLight = true,
}) => {
  if (!activeTab) return null;
  const content = LEGAL_COPY[activeTab];

  return (
    <div role="dialog" aria-modal="true" aria-label="Legal and Compliance" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div
        className={`w-full max-w-2xl rounded-2xl border p-6 space-y-4 shadow-2xl ${
          isLight ? 'bg-white border-neutral-200 text-neutral-900' : 'bg-slate-900 border-slate-700 text-slate-100'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold text-base">
            <Shield className="w-4 h-4 text-indigo-500" />
            <span>Legal &amp; Compliance</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal modal"
            className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-neutral-200 dark:border-slate-800 pb-3">
          {(['privacy', 'terms', 'dmca', 'coppa'] as LegalDocTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => onSelectTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wide ${
                activeTab === tab
                  ? 'bg-indigo-600 text-white'
                  : isLight
                  ? 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-bold">{content.title}</h3>
          <p className="text-xs text-neutral-500">{content.subtitle}</p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs leading-relaxed pt-1">
            {content.points.map((pt) => (
              <li key={pt}>{pt}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
