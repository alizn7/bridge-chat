import { readStore, writeStore } from './browser';

const SILENT = 'gozar_silent';
let audio: AudioContext | null = null;

export const isSilent = () => readStore(SILENT) === '1';
export const setSilent = (on: boolean) => writeStore(SILENT, on ? '1' : null);

export const notificationState = (): NotificationPermission | 'unsupported' =>
  typeof Notification === 'undefined' || !window.isSecureContext ? 'unsupported' : Notification.permission;

const chime = () => {
  try {
    audio ??= new AudioContext();
    const start = audio.currentTime;
    [660, 880].forEach((frequency, i) => {
      const osc = audio!.createOscillator();
      const gain = audio!.createGain();
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, start + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.09 + 0.22);
      osc.connect(gain).connect(audio!.destination);
      osc.start(start + i * 0.09);
      osc.stop(start + i * 0.09 + 0.25);
    });
  } catch {}
};

export const notify = async (title: string, body: string, conversationId: number) => {
  if (!isSilent()) chime();
  if (!document.hidden || notificationState() !== 'granted') return;
  const options: NotificationOptions = {
    body,
    icon: '/icons/icon-192.png',
    tag: `chat-${conversationId}`,
    silent: true,
    dir: 'rtl',
    data: { url: `/chat/${conversationId}` },
  };
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration) await registration.showNotification(title, options);
  else new Notification(title, options);
};
