import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "kr.ajit.app",
  appName: "아지트",
  webDir: "dist",
  ios: {
    scrollEnabled: false,
    contentInset: "never", // CSS applies safe-area insets to controls.
  },
};

export default config;
