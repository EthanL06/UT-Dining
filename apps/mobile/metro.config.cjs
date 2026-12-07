const { getPostHogExpoConfig } = require('posthog-react-native/metro');
const { withNativeWind } = require('nativewind/metro');

const config = getPostHogExpoConfig(__dirname);

config.transformer.minifierConfig = {
  compress: {
    drop_console: true,
  },
};

config.resolver.sourceExts.push('sql');

module.exports = withNativeWind(config, { input: './global.css' });
