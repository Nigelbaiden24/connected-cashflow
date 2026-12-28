import type { CapacitorConfig } from "@capacitor/cli";

// appId can never change after the first store upload.
const config: CapacitorConfig = {
  appId: "uk.co.flowpulse.app",
  appName: "FlowPulse",
  webDir: "dist",
  // Shown for the moment before the first screen appears.
  backgroundColor: "#060c19",
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: {
      insetsHandling: "native",
      // Light clock and battery on the app's dark background.
      style: "DARK",
    },
  },
};

export default config;
