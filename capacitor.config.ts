import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dorm.suguang',
  appName: '宿光小窝',
  webDir: 'dist',
  server: {
    url: 'https://liuhongbo20080713-bot.github.io/Dorm------app/',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
