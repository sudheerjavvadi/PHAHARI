// @testing-library/react-native v14 registers built-in Jest matchers automatically on import.
import '@testing-library/react-native';

// Lightweight icon stub so RNTL component tests do not load native font assets.
jest.mock('@expo/vector-icons', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { createElement } = require('react');
  const { Text } = require('react-native');
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    Ionicons: (props: { name?: string; testID?: string }) =>
      createElement(Text, { testID: props.testID, accessible: false }, props.name ?? ''),
  };
});
