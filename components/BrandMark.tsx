import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { strings } from '../i18n/enGB';
import { useAppTheme } from '../providers/AppProvider';
import { spacing, typography } from '../theme/tokens';

export interface BrandMarkProps {
  readonly size?: number;
  readonly color?: string;
  readonly accentColor?: string;
  readonly showWordmark?: boolean;
  readonly monochrome?: boolean;
}

/**
 * Original PRAHARI "Lookout Bubble" mark: a calm message bubble enclosing
 * a minimalist architectural watchtower and beacon dot. No eye, lock, or shield clone.
 */
export function BrandMark({
  size = 44,
  color,
  accentColor,
  showWordmark = false,
  monochrome = false,
}: BrandMarkProps) {
  const { colors } = useAppTheme();
  const primaryFill = color ?? colors.primary;
  const beaconFill = monochrome ? primaryFill : (accentColor ?? colors.primary);

  return (
    <View style={showWordmark ? styles.withWordmark : undefined}>
      <Svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        accessibilityLabel="PRAHARI logo mark"
        accessibilityRole="image"
      >
        {/* Outer rounded speech bubble frame */}
        <Path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M16 10h32c6.627 0 12 5.373 12 12v18c0 6.627-5.373 12-12 12H27.5L15 58.5V52C9.5 50.5 4 46 4 40V22c0-6.627 5.373-12 12-12Zm0 5.5c-3.59 0-6.5 2.91-6.5 6.5v18c0 3.59 2.91 6.5 6.5 6.5h32c3.59 0 6.5-2.91 6.5-6.5V22c0-3.59-2.91-6.5-6.5-6.5H16Z"
          fill={primaryFill}
        />
        {/* Horizon base */}
        <Rect x="17" y="38.5" width="30" height="3.5" rx="1.75" fill={primaryFill} />
        {/* Watchtower trapezoid with serene arched doorway cutout */}
        <Path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M27 26h10l3.5 13h-17L27 26Zm5 6a2.3 2.3 0 0 0-2.3 2.3V39h4.6v-4.7A2.3 2.3 0 0 0 32 32Z"
          fill={primaryFill}
        />
        {/* Lookout cap */}
        <Rect x="24" y="22.8" width="16" height="3.2" rx="1.6" fill={primaryFill} />
        {/* Beacon dot */}
        <Circle cx="32" cy="18.6" r="2.2" fill={beaconFill} />
      </Svg>
      {showWordmark ? (
        <View style={styles.wordmarkBlock}>
          <Text
            style={[styles.wordmark, { color: primaryFill }]}
            maxFontSizeMultiplier={1.6}
          >
            {strings.appName}
          </Text>
          <Text
            style={[styles.tagline, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.4}
          >
            {strings.appTagline}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  withWordmark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  wordmarkBlock: {
    flexShrink: 1,
  },
  wordmark: {
    ...typography.title,
    letterSpacing: 1.6,
  },
  tagline: {
    ...typography.caption,
  },
});
