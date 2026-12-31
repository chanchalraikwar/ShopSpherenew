import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

if (Capacitor.getPlatform() === 'android') {
  document.documentElement.classList.add('shopsphere-android');
  void App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else void App.minimizeApp();
  }).catch(error => console.warn('Android back handler unavailable', error));
}
