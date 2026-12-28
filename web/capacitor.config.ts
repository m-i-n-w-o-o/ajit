import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "kr.ajit.app",
  appName: "아지트",
  webDir: "dist",
  ios: {
    scrollEnabled: false,
    contentInset: "never", // The native container already constrains the view to the safe area.
  },
};

export default config;
