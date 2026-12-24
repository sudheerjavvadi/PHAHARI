import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { InMemoryEventRepository } from '../data/adapters/inMemoryEventRepository';
import { SAMPLE_EVENTS } from '../data/fixtures/sampleEvents';
import { createAppError } from '../domain/models';
import { ActivityScreen } from '../features/activity/ActivityScreen';
import { EventDetailScreen } from '../features/events/EventDetailScreen';
import { HomeScreen } from '../features/home/HomeScreen';
import { PermissionsScreen } from '../features/onboarding/PermissionsScreen';
import { PrivacyScreen } from '../features/onboarding/PrivacyScreen';
import { WelcomeScreen } from '../features/onboarding/WelcomeScreen';
import { ProtectionScreen } from '../features/protection/ProtectionScreen';
import { DataPrivacyScreen } from '../features/settings/DataPrivacyScreen';
import { AppProvider } from '../providers/AppProvider';
import {
  createDemoDependencies,
  setAppDependencies,
} from '../providers/compositionRoot';
import { usePrahariStore } from '../stores/usePrahariStore';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  },
}));

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 360, height: 780 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderWithProviders(ui: ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <AppProvider>{ui}</AppProvider>
    </SafeAreaProvider>,
  );
}

describe('PRAHARI P0/P1 screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setAppDependencies(createDemoDependencies(SAMPLE_EVENTS));
    usePrahariStore.getState().resetStoreForTests();
  });

  it('Welcome routes to Privacy on Continue and Home without consent on Explore demo', async () => {
    const view = await renderWithProviders(<WelcomeScreen />);
    await waitFor(() => expect(view.getByTestId('welcome-continue')).toBeTruthy());

    await fireEvent.press(view.getByTestId('welcome-continue'));
    expect(router.push).toHaveBeenCalledWith('/privacy');

    await fireEvent.press(view.getByTestId('welcome-explore-demo'));
    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith('/(tabs)/home');
      expect(usePrahariStore.getState().preferences.consentStatus).toBe('unset');
    });
  });

  it('Privacy handles accept and decline paths distinctly', async () => {
    const view = await renderWithProviders(<PrivacyScreen />);
    await fireEvent.press(view.getByTestId('privacy-accept'));
    await waitFor(() => {
      expect(usePrahariStore.getState().preferences.consentStatus).toBe('accepted');
      expect(router.push).toHaveBeenCalledWith('/permissions');
    });

    await fireEvent.press(view.getByTestId('privacy-decline'));
    await waitFor(() => {
      expect(usePrahariStore.getState().preferences.consentStatus).toBe('declined');
      expect(router.replace).toHaveBeenCalledWith('/(tabs)/home');
    });
  });

  it('Permissions updates simulated choice while keeping actual capability unavailable', async () => {
    const view = await renderWithProviders(<PermissionsScreen />);
    await waitFor(() => expect(view.getByTestId('perm-grant-sms')).toBeTruthy());

    await fireEvent.press(view.getByTestId('perm-grant-sms'));
    await waitFor(() => {
      expect(view.getByTestId('perm-status-sms')).toHaveTextContent(
        /Simulated granted/,
      );
    });
    expect(view.getAllByText(/Actual capability: Unavailable in demo/).length).toBe(3);

    await fireEvent.press(view.getByTestId('perm-revoke-sms'));
    await waitFor(() => {
      expect(view.getByTestId('perm-status-sms')).toHaveTextContent(/Revoked/);
    });
  });

  it('Home displays demo banner, monitoring unavailable, count 17, alert dismiss, and limited banner when declined', async () => {
    await usePrahariStore.getState().hydrate();
    await usePrahariStore.getState().setConsent('declined');

    const view = await renderWithProviders(<HomeScreen />);
    await waitFor(() => {
      expect(view.getByTestId('demo-banner')).toBeTruthy();
      expect(view.getByTestId('home-limited-banner')).toBeTruthy();
      expect(view.getByTestId('home-sample-count')).toHaveTextContent('17');
      expect(view.getByTestId('home-sample-alert')).toBeTruthy();
    });

    await fireEvent.press(view.getByTestId('home-alert-review'));
    expect(router.push).toHaveBeenCalledWith('/event/evt-002');

    await fireEvent.press(view.getByTestId('home-alert-dismiss'));
    await waitFor(() => {
      expect(view.queryByTestId('home-sample-alert')).toBeNull();
    });
  });

  it('Activity distinguishes no matches from empty history and confirms delete/clear/cancel', async () => {
    await usePrahariStore.getState().hydrate();
    const view = await renderWithProviders(<ActivityScreen />);

    await waitFor(() => {
      expect(view.getByTestId('activity-count')).toHaveTextContent(
        'Showing 17 of 17 sample',
      );
    });

    // Search producing no matches
    await fireEvent.changeText(
      view.getByTestId('activity-search-input'),
      'zzzz-no-such-sender',
    );
    await waitFor(() => {
      expect(view.getByTestId('activity-no-matches')).toBeTruthy();
    });

    // Reset filters
    await fireEvent.press(view.getByTestId('activity-reset-filters'));
    await waitFor(() => {
      expect(view.getByTestId('event-row-evt-002')).toBeTruthy();
    });

    // Delete one: cancel preserves record
    await fireEvent.press(view.getByTestId('event-delete-evt-002'));
    await fireEvent.press(view.getByTestId('confirm-delete-one-cancel'));
    expect(usePrahariStore.getState().fullScopeTotal).toBe(17);

    // Clear all: confirm empties history distinctly
    await fireEvent.press(view.getByTestId('activity-clear-all'));
    await fireEvent.press(view.getByTestId('confirm-clear-all-confirm'));
    await waitFor(() => {
      expect(view.getByTestId('activity-empty-history')).toBeTruthy();
      expect(usePrahariStore.getState().fullScopeTotal).toBe(0);
    });
  });

  it('Activity shows error state with retry when repository fails', async () => {
    const repo = new InMemoryEventRepository({ initialEvents: SAMPLE_EVENTS });
    setAppDependencies({ ...createDemoDependencies(), eventRepository: repo });
    await usePrahariStore.getState().hydrate();
    // Simulate a fresh empty list reload failure
    usePrahariStore.setState({ events: [], listError: null, isLoadingList: false });
    repo.setNextFailure(
      createAppError('unavailable', 'Demo store temporarily unavailable.', true),
    );
    await usePrahariStore.getState().loadEvents({ reset: true });

    const view = await renderWithProviders(<ActivityScreen />);
    await waitFor(() => {
      expect(view.getByTestId('activity-error')).toBeTruthy();
    });
    await fireEvent.press(view.getByTestId('activity-error-action'));
    await waitFor(() => {
      expect(view.getByTestId('event-row-evt-001')).toBeTruthy();
    });
  });

  it('EventDetail renders high risk, inconclusive score null, and invalid ID fallback', async () => {
    const highView = await renderWithProviders(<EventDetailScreen eventId="evt-002" />);
    await waitFor(() => {
      expect(highView.getByTestId('detail-risk-badge')).toHaveTextContent(
        /High risk/,
      );
      expect(highView.getByTestId('detail-score')).toHaveTextContent(/86 \/ 100/);
    });

    const incView = await renderWithProviders(<EventDetailScreen eventId="evt-004" />);
    await waitFor(() => {
      expect(incView.getByTestId('detail-risk-badge')).toHaveTextContent(
        /Inconclusive/,
      );
      expect(incView.getByTestId('detail-score')).toHaveTextContent(
        /Unavailable \(insufficient evidence\)/,
      );
    });

    const badView = await renderWithProviders(<EventDetailScreen eventId="bad/id!" />);
    await waitFor(() => {
      expect(badView.getByTestId('detail-not-found')).toBeTruthy();
    });
  });

  it('Protection toggles pause preference and DataPrivacy confirms consent revoke', async () => {
    await usePrahariStore.getState().hydrate();
    await usePrahariStore.getState().setConsent('accepted');

    const prot = await renderWithProviders(<ProtectionScreen />);
    await waitFor(() => {
      expect(prot.getByTestId('protection-pref-sms')).toHaveTextContent(/Ready/);
    });
    await fireEvent.press(prot.getByTestId('protection-toggle-sms'));
    await waitFor(() => {
      expect(prot.getByTestId('protection-pref-sms')).toHaveTextContent(/Paused/);
    });

    const privacy = await renderWithProviders(<DataPrivacyScreen />);
    await fireEvent.press(privacy.getByTestId('privacy-revoke-btn'));
    await fireEvent.press(privacy.getByTestId('confirm-revoke-consent-confirm'));
    await waitFor(() => {
      expect(usePrahariStore.getState().preferences.consentStatus).toBe('revoked');
    });
  });
});
