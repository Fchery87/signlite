import { STRINGS } from './strings';

export type PrivacyProofItem = {
  key: 'csp' | 'sanitization' | 'offline';
  title: string;
  body: string;
  /** Where the guarantee lives in this repository, shown as evidence. */
  source: string;
};

/** The claims behind the header privacy chip. Every claim is cross-checked
 *  against its enforcing artifact by tests/unit/privacy-proof.test.ts, so a
 *  copy edit that outdates the guarantee fails the build. */
export const PRIVACY_PROOF: { chip: string; title: string; intro: string; items: PrivacyProofItem[] } = {
  chip: STRINGS.privacy.chip,
  title: STRINGS.privacy.modalTitle,
  intro: STRINGS.privacy.intro,
  items: [
    {
      key: 'csp',
      title: STRINGS.privacy.csp.title,
      body: STRINGS.privacy.csp.body,
      source: 'public/_headers'
    },
    {
      key: 'sanitization',
      title: STRINGS.privacy.sanitization.title,
      body: STRINGS.privacy.sanitization.body,
      source: 'src/pdf/exportPolicy.ts'
    },
    {
      key: 'offline',
      title: STRINGS.privacy.offline.title,
      body: STRINGS.privacy.offline.body,
      source: 'scripts/pwa-build.mjs'
    }
  ]
};
