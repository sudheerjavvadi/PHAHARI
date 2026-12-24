import { useLocalSearchParams } from 'expo-router';

import { ChannelListScreen } from '../../features/channels/ChannelListScreen';

export default function ChannelListRoute() {
  const { channel } = useLocalSearchParams<{ channel?: string }>();
  return <ChannelListScreen channelParam={channel} />;
}
