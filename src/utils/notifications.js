import * as Notifications from 'expo-notifications'
import * as Device from 'expo-device'
import Constants from 'expo-constants'
import { Platform, I18nManager } from 'react-native'
import api from '../services/api'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList:   true,
    shouldPlaySound: true,
    shouldSetBadge:  true,
  }),
})

export async function registerForPushNotifications() {
  if (!Device.isDevice) return null

  const { status: existing } = await Notifications.getPermissionsAsync()
  let finalStatus = existing
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync()
    finalStatus = status
  }
  if (finalStatus !== 'granted') return null

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    })
  }

  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId
    if (!projectId) return null
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data
    // lang: pushes arrive in the language the app is in (the app reloads on a language change).
    await api.patch('/auth/push-token', { push_token: token, lang: I18nManager.isRTL ? 'ar' : 'en' })
    return token
  } catch (e) {
    // Most common cause on Android: Firebase/FCM credentials missing from the build.
    console.warn('[push] registration failed:', e?.message)
    return null
  }
}

// Where tapping a push should go, by its notification type.
export function pushTarget(type = '') {
  if (type === 'penalty_issued') return '/penalties'
  if (/_decided$/.test(type)) return '/(tabs)/requests'
  if (type === 'approval_requested' || type === 'approval_escalated') return '/(tabs)/approvals'
  return '/notifications'
}

