module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      // MUST be first
      "react-native-reanimated/plugin",
         // then NativeWind
    ],
  };
};
