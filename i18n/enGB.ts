import { type Channel, type EventCategory, type RiskLevel } from '../domain/models';

export const strings = {
  appName: 'PRAHARI',
  appTagline: 'Calm watchman for suspicious messages and calls',
  demoBanner: 'Demo mode - sample data',
  demoBannerSub:
    'Frontend preview only. Live monitoring is unavailable and no real messages, calls or contacts are read.',
  localeNote: 'UK English · India localisation-ready',

  tabs: {
    home: 'Home',
    activity: 'Activity',
    protection: 'Protection',
    settings: 'Settings',
  },

  risk: {
    high: 'High risk',
    suspicious: 'Suspicious',
    low_observed_risk: 'Low observed risk',
    inconclusive: 'Inconclusive',
  } satisfies Record<RiskLevel, string>,

  riskHelp: {
    high: 'Multiple warning signals appeared in this sample record. Verify directly using an official number or app.',
    suspicious: 'Some caution signals were noted. Do not share codes or rush to pay.',
    low_observed_risk: 'No strong warning signals were seen in the available preview. This does not guarantee safety.',
    inconclusive: 'Some checks were unavailable or failed, so PRAHARI could not treat this as low risk.',
  } satisfies Record<RiskLevel, string>,

  channel: {
    sms: 'SMS',
    email: 'Email',
    call: 'Calls',
  } satisfies Record<Channel, string>,

  channelRole: {
    core: 'Core demo channel',
    secondary: 'Secondary preview channel',
    conditional: 'Conditional metadata only',
  },

  category: {
    banking: 'Banking',
    payments: 'Payments',
    delivery: 'Delivery',
    lottery: 'Prize / Lottery',
    job: 'Job offer',
    utility: 'Utility',
    authority: 'Authority',
    invoice: 'Invoice',
    promotion: 'Promotion',
    personal: 'Personal',
    authentication: 'Sign-in / Code',
    unknown: 'Unknown',
  } satisfies Record<EventCategory, string>,

  analysisStatus: {
    complete: 'Complete (demo rules)',
    partial: 'Partial checks',
    failed: 'Check failed',
    unavailable: 'Unavailable',
  },

  contentAvailability: {
    preview_only: 'Short preview only',
    metadata_only: 'Metadata only (no body)',
    unavailable: 'Preview unavailable',
    restricted: 'Restricted by OS demo boundary',
  },

  findingStatus: {
    ok: 'Checked',
    skipped: 'Skipped',
    timeout: 'Timed out',
    error: 'Error',
    unavailable: 'Unavailable',
  },

  welcome: {
    title: 'Calm guidance when messages look uncertain',
    body: 'PRAHARI explains why a sample SMS, email preview or call looks risky. It never blocks, hides or deletes your real communications.',
    bullet1: 'Sample data only — synthetic aliases, .example domains and reserved numbers.',
    bullet2: 'No real SMS, call-log, contacts, notification or accessibility permissions.',
    bullet3: 'Local demo mode — no cloud sync, accounts, ads or analytics.',
    continueCta: 'Continue',
    exploreDemoCta: 'Explore demo',
  },

  privacy: {
    title: 'Your privacy boundaries',
    intro:
      'Before reviewing the demo setup, please note how PRAHARI is designed to handle information.',
    items: [
      {
        title: 'Previews only',
        body: 'Demo records describe short previews or call metadata. Raw personal message archives are never stored here.',
      },
      {
        title: 'Local filtering',
        body: 'All sorting, filtering and rule explanations run locally in memory inside this demo app.',
      },
      {
        title: 'No past inbox scanning',
        body: 'PRAHARI does not read historical SMS threads, emails or call logs.',
      },
      {
        title: 'Optional future checks',
        body: 'Remote assessment checks are off and unavailable in this build. Nothing is uploaded.',
      },
    ],
    acceptCta: 'Accept & continue',
    declineCta: 'Not now',
    footerNote: 'You can review or revoke consent at any time in Settings → Data & privacy.',
  },

  permissions: {
    title: 'Simulated permissions',
    intro:
      'These toggles let you preview how consent choices behave. They do not request real Android permissions and actual monitoring remains unavailable.',
    grant: 'Simulate grant',
    deny: 'Deny',
    revoke: 'Revoke',
    continueCta: 'Go to Home',
    statusPrefix: 'Simulated choice:',
    actualLabel: 'Actual capability: Unavailable in demo',
  },

  home: {
    title: 'Home',
    monitoringUnavailableTitle: 'Live monitoring is unavailable',
    monitoringUnavailableBody:
      'This build is a frontend demo. PRAHARI explains synthetic sample events and cannot observe real SMS, emails or calls.',
    limitedModeBanner:
      'Consent declined — limited demo view. You can still inspect sample guidance or update your choice in Settings.',
    sampleAlertTitle: 'Sample warning preview',
    sampleAlertBody:
      'Example alert: Bank code request from an unfamiliar alias marked High risk in demo data.',
    reviewDetails: 'Review details',
    dismiss: 'Dismiss',
    statsHeading: 'Sample overview',
    recentHeading: 'Recent high & suspicious events',
    recentEmpty: 'No high-risk or suspicious sample records remain in the current history.',
    viewAllActivity: 'View all activity',
    channelsHeading: 'Channel capabilities',
  },

  activity: {
    title: 'Activity',
    searchPlaceholder: 'Search aliases or categories',
    searchLabel: 'Search sample events by sender alias or category',
    sortLabel: 'Sort order',
    resetFilters: 'Reset',
    clearAll: 'Clear all',
    clearAllTitle: 'Clear all demo records?',
    clearAllMessage:
      'This removes every synthetic sample record from the current in-memory session. Real messages on your phone are never affected.',
    clearAllConfirm: 'Clear demo records',
    deleteOneTitle: 'Delete this demo record?',
    deleteOneMessage:
      'Only this synthetic sample record will be removed from the demo history. Real messages are untouched.',
    deleteOneConfirm: 'Delete record',
    cancel: 'Cancel',
    emptyTitle: 'Demo history is empty',
    emptyBody: 'All sample records have been cleared for this session.',
    noMatchesTitle: 'No matching sample events',
    noMatchesBody: 'Try broadening your search text or resetting the channel, risk or date filters.',
    loadMore: 'Load more',
    errorTitle: 'Could not load sample activity',
    retry: 'Try again',
  },

  detail: {
    title: 'Event details',
    notFoundTitle: 'Sample record not found',
    notFoundBody: 'The requested event ID is invalid or has already been deleted from this demo session.',
    backToActivity: 'Back to Activity',
    scoreLabel: 'Rule score (not a probability)',
    scoreUnavailable: 'Unavailable (insufficient evidence)',
    evidenceHeading: 'Findings & rule checks',
    unavailableChecksHeading: 'Unavailable checks',
    recommendedActionHeading: 'Suggested next step',
    ruleVersionLabel: 'Rule version',
    inertNote: 'Any domains or numbers shown below are inert text examples and cannot be opened or dialled.',
    deleteCta: 'Delete demo record',
  },

  protection: {
    title: 'Protection',
    intro:
      'Manage your demo pause preferences separately from actual device monitoring capability.',
    actualStatusNote:
      'Actual monitoring capability is unavailable across all channels in this frontend demo. Pausing only records your local preference.',
    pausedLabel: 'Demo preference: Paused',
    activeLabel: 'Demo preference: Ready (simulated)',
    pauseCta: 'Pause preference',
    resumeCta: 'Resume preference',
    openChannelList: 'View channel events',
  },

  settings: {
    title: 'Settings',
    dataPrivacy: 'Data & privacy',
    dataPrivacySub: 'Review consent, demo history lifecycle and retention',
    permissions: 'Simulated permissions',
    permissionsSub: 'Preview grant, deny and revoke states (no real OS access)',
    accessibility: 'Accessibility',
    accessibilitySub: 'Theme, text scaling guidance and simplified wording',
    about: 'About & help',
    aboutSub: 'Version, purpose, demo boundaries and India localisation',
    lifecycleTitle: 'In-memory demo lifecycle',
    lifecycleBody:
      'All preferences, consent choices and deletions are kept strictly in app memory for this session. Restarting the app returns to the Welcome screen with the original synthetic sample records.',
    remoteChecksTitle: 'Remote checks',
    remoteChecksValue: 'Off · Unavailable in demo',
    revokeConsentCta: 'Revoke consent',
    grantConsentCta: 'Accept consent',
    revokeConfirmTitle: 'Revoke demo consent?',
    revokeConfirmMessage:
      'Your simulated consent will be marked as revoked and simulated permissions will be reset to revoked.',
    retentionHeading: 'Retention preference (demo)',
    retentionNote: 'Records your preferred window for a future version; this demo stays in memory only.',
  },

  about: {
    title: 'About & help',
    versionLabel: 'Version',
    versionValue: '0.1.0 (Frontend demo)',
    purposeTitle: 'What PRAHARI is',
    purposeBody:
      'PRAHARI is an accessibility-first Android interface demo designed to help readers stay calm and understand why a message or call preview may deserve a second look.',
    limitsTitle: 'What PRAHARI cannot do here',
    limits: [
      'Cannot read real SMS, email, notifications, contacts or call logs.',
      'Cannot block callers, delete real messages or act as antivirus.',
      'Cannot guarantee safety — "Low observed risk" never means 100% safe.',
      'Cannot verify caller identity from metadata alone.',
      'Does not send data to servers or show ads.',
    ],
  },
} as const;
