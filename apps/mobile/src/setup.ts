// Imported before anything else. Provides what the engine expects from a
// browser and a bundler, and React Native doesn't have.
import "expo";
import { getRandomValues } from "expo-crypto";

// (Babel turns `import.meta` into an object that all modules share)
import.meta.env = {
  MODE: "production",
  PROD: true,
  DEV: false,
};

// for nanoid, which creates the ids of elements
(globalThis as { crypto?: object }).crypto ??= { getRandomValues };
