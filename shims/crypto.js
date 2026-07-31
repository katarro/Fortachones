// Shim for Node.js 'crypto' module in React Native
// React Native 0.71+ exposes global.crypto (WebCrypto API)
module.exports = {
  webcrypto: global.crypto,
  getRandomValues: (arr) => global.crypto.getRandomValues(arr),
  randomUUID: () => global.crypto.randomUUID(),
};
