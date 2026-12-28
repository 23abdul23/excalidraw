module.exports = (api) => {
  api.cache(true);
  return {
    // Hermes can't parse the engine's `import.meta`; see src/setup.ts
    presets: [["babel-preset-expo", { unstable_transformImportMeta: true }]],
  };
};
