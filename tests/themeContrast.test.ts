import { darkPalette, lightPalette } from '../theme/tokens';
import { contrastRatio } from '../utils/contrast';

describe('Theme WCAG contrast compliance', () => {
  const palettes = [
    { name: 'light', p: lightPalette },
    { name: 'dark', p: darkPalette },
  ];

  for (const { name, p } of palettes) {
    describe(`${name} palette`, () => {
      const pairs: [string, string, string][] = [
        ['text on bg', p.text, p.bg],
        ['text on surface', p.text, p.surface],
        ['secondary on bg', p.secondary, p.bg],
        ['secondary on surface', p.secondary, p.surface],
        ['primary on bg', p.primary, p.bg],
        ['primary on surface', p.primary, p.surface],
        ['onPrimary on primary', p.onPrimary, p.primary],
        ['bannerText on bannerBg', p.bannerText, p.bannerBg],
        ['dangerText on dangerBg', p.dangerText, p.dangerBg],
        ['risk.high fg on tint', p.risk.high.foreground, p.risk.high.background],
        [
          'risk.suspicious fg on tint',
          p.risk.suspicious.foreground,
          p.risk.suspicious.background,
        ],
        [
          'risk.low_observed_risk fg on tint',
          p.risk.low_observed_risk.foreground,
          p.risk.low_observed_risk.background,
        ],
        [
          'risk.inconclusive fg on tint',
          p.risk.inconclusive.foreground,
          p.risk.inconclusive.background,
        ],
      ];

      it.each(pairs)('%s meets 4.5:1 AA minimum', (_label, fg, bg) => {
        expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
      });
    });
  }
});
