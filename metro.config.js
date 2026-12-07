const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Metro does not need to crawl the Python environment or Git history. encountering heap overflows
config.resolver.blockList = [
  ...config.resolver.blockList,
  /(?:^|[\\/])(?:\.myenv|\.venv|venv|\.git)(?:[\\/]|$)/,
];

const ALIASES = {
  tslib: path.join(path.dirname(require.resolve('tslib')), 'tslib.es6.js'),
};

config.resolver.resolveRequest = (context, moduleName, platform) => {
  return context.resolveRequest(
    context,
    ALIASES[moduleName] ?? moduleName,
    platform
  );
};

module.exports = config;
