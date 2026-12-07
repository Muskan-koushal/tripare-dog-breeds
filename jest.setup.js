// Native modules are not available under Jest; unit tests exercise pure logic.
jest.mock('@op-engineering/op-sqlite', () => ({
  open: () => ({
    execute: jest.fn(async () => ({ rows: [], rowsAffected: 0 })),
    transaction: jest.fn(async fn => fn({ execute: jest.fn(async () => ({ rows: [] })) })),
  }),
}));
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

jest.mock('react-native-bootsplash', () => ({
  hide: jest.fn(() => Promise.resolve()),
  isVisible: jest.fn(() => false),
  useHideAnimation: jest.fn(() => ({ container: { style: {}, onLayout: jest.fn() }, logo: { source: 0 }, brand: { source: 0 } })),
}));
