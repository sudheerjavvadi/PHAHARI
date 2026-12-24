import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DemoBanner } from '../../components/DemoBanner';
import { EventRow } from '../../components/EventRow';
import { StateView } from '../../components/StateView';
import { isChannel } from '../../domain/validation';
import { strings } from '../../i18n/enGB';
import { useAppTheme } from '../../providers/AppProvider';
import { usePrahariStore } from '../../stores/usePrahariStore';
import { layout, radius, spacing, typography } from '../../theme/tokens';

export interface ChannelListScreenProps {
  readonly channelParam: string | undefined;
}

export function ChannelListScreen({ channelParam }: ChannelListScreenProps) {
  const { colors } = useAppTheme();
  const summaryEvents = usePrahariStore((state) => state.summaryEvents);
  const capabilities = usePrahariStore((state) => state.capabilities);

  const validChannel = isChannel(channelParam) ? channelParam : null;

  const events = useMemo(() => {
    if (!validChannel) {
      return [];
    }
    return summaryEvents.filter((item) => item.channel === validChannel);
  }, [summaryEvents, validChannel]);

  const capability = validChannel
    ? capabilities.find((item) => item.channel === validChannel)
    : undefined;

  if (!validChannel) {
    return (
      <SafeAreaView
        style={[styles.safe, { backgroundColor: colors.bg }]}
        edges={['bottom', 'left', 'right']}
      >
        <View style={styles.pad}>
          <DemoBanner compact />
          <StateView
            kind="unavailable"
            title="Channel not found"
            body="Select SMS, Email or Calls from Protection or Home."
            actionLabel="Go to Protection"
            onAction={() => router.replace('/(tabs)/protection')}
            testID="channel-invalid"
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.bg }]}
      edges={['bottom', 'left', 'right']}
    >
      <FlatList
        testID={`channel-list-${validChannel}`}
        data={events}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.pad}>
            <DemoBanner compact />
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.text }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.channel[validChannel]} sample events
            </Text>
            {capability ? (
              <View
                style={[
                  styles.noteBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[styles.noteTitle, { color: colors.text }]}
                  maxFontSizeMultiplier={1.8}
                >
                  {strings.channelRole[capability.role]} · Unavailable in demo
                </Text>
                <Text
                  style={[styles.noteBody, { color: colors.secondary }]}
                  maxFontSizeMultiplier={1.8}
                >
                  {capability.limitation}
                </Text>
                {validChannel === 'call' ? (
                  <Text
                    style={[styles.callNote, { color: colors.primary }]}
                    maxFontSizeMultiplier={1.7}
                  >
                    Call records display demo metadata only. Caller identity is never claimed or verified here.
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <StateView
            kind="empty"
            title={`No ${strings.channel[validChannel]} sample events`}
            body="Records for this channel may have been cleared during this demo session."
            testID={`channel-empty-${validChannel}`}
          />
        }
        renderItem={({ item }) => (
          <EventRow
            event={item}
            onPress={(selected) => router.push(`/event/${selected.id}`)}
          />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingBottom: spacing.xxl,
  },
  pad: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    ...typography.heading,
  },
  noteBox: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  noteTitle: {
    ...typography.bodyMedium,
  },
  noteBody: {
    ...typography.bodySm,
  },
  callNote: {
    ...typography.caption,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
});
