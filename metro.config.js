const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Three.js ships some .cjs files that Metro needs to resolve
config.resolver.sourceExts.push('cjs');

module.exports = config;
