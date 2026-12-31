import { Capacitor } from '@capacitor/core';

const isNativeApp = Capacitor.isNativePlatform();

const isLocalDevelopment =
  !isNativeApp &&
  typeof window !== 'undefined' &&
  (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  );

export const API_ORIGIN = isLocalDevelopment
  ? 'http://localhost:5080'
  : 'https://shopsphere-api-ko8x.onrender.com';

export const API_BASE_URL = `${API_ORIGIN}/api`;