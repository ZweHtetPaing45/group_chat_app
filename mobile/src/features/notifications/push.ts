import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { api } from '../../services/api';

const KEY = 'commons.push.enabled.v1';
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
});
export async function pushEnabled() { return (await SecureStore.getItemAsync(KEY)) === 'true'; }
export async function registerPush(requestPermission: boolean, foreground: boolean) {
  if (!Device.isDevice) throw new Error('Push notifications require a physical device.');
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw new Error('Push notifications require an Expo project ID in this build.');
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('commons', {
    name: 'Group messages', importance: Notifications.AndroidImportance.DEFAULT, sound: 'default',
  });
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && requestPermission) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Notification permission was denied. You can enable it in device settings.');
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await api.post('/mobile/device', { token, foreground });
  await SecureStore.setItemAsync(KEY, 'true');
}
export async function disablePush() {
  await SecureStore.setItemAsync(KEY, 'false');
  await api.delete('/mobile/device');
}
export async function pushForeground(active: boolean) {
  if (await pushEnabled()) await api.patch('/mobile/device/foreground', { active });
}
