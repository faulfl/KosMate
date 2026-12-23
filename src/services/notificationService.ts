import Constants from "expo-constants";
import * as Device from "expo-device";
import {
  AndroidImportance,
  cancelAllScheduledNotificationsAsync,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getExpoPushTokenAsync,
  getPermissionsAsync,
  type NotificationRequest,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
} from "expo-notifications";
import { Platform } from "react-native";

export const DEFAULT_CHANNEL_ID = "default";

export const ALLOWED_NOTIFICATION_ROUTES = [
  "/",
  "/food",
  "/shopping",
  "/notes",
  "/notifications",
] as const;

export type AllowedNotificationRoute =
  (typeof ALLOWED_NOTIFICATION_ROUTES)[number];

export type PushRegistrationStatus =
  | "granted"
  | "denied"
  | "unsupported"
  | "error";

export type PushRegistrationResult = {
  token: string | null;
  status: PushRegistrationStatus;
  message: string;
};

export type ReceivedNotificationRecord = {
  id: string;
  title: string;
  body: string;
  targetRoute: AllowedNotificationRoute;
  rawData: Record<string, unknown>;
  receivedAt: string;
};

const ROUTE_SET = new Set<string>(ALLOWED_NOTIFICATION_ROUTES);

export function resolveNotificationRoute(
  data: Record<string, unknown> | undefined,
): AllowedNotificationRoute {
  const screen = data?.screen;
  if (typeof screen === "string") {
    const normalized = screen.trim();
    if (ROUTE_SET.has(normalized)) {
      return normalized as AllowedNotificationRoute;
    }
  }
  return "/";
}

export async function ensureNotificationChannelAsync(): Promise<void> {
  if (Platform.OS !== "android") return;

  await setNotificationChannelAsync(DEFAULT_CHANNEL_ID, {
    name: "Pengingat KosMate",
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#DFAF34",
  });
}

export async function ensureLocalNotificationPermissionAsync(): Promise<{
  granted: boolean;
  message: string;
}> {
  if (Platform.OS === "web") {
    return {
      granted: false,
      message:
        "Notifikasi lokal tidak didukung di browser web. Gunakan perangkat Android atau iOS.",
    };
  }

  // Android 13+ expects a notification channel before requesting POST_NOTIFICATIONS.
  await ensureNotificationChannelAsync();

  const existing = await getPermissionsAsync();
  let finalStatus = existing.status;

  if (finalStatus !== "granted") {
    const requested = await requestPermissionsAsync();
    finalStatus = requested.status;
  }

  if (finalStatus !== "granted") {
    return {
      granted: false,
      message:
        "Izin notifikasi ditolak. Aktifkan izin notifikasi KosMate di pengaturan perangkat.",
    };
  }

  return {
    granted: true,
    message: "Izin notifikasi aktif.",
  };
}

export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  if (Platform.OS === "web") {
    return {
      token: null,
      status: "unsupported",
      message: "Expo Push Token tidak didukung di browser web.",
    };
  }

  await ensureNotificationChannelAsync();

  if (!Device.isDevice) {
    return {
      token: null,
      status: "unsupported",
      message:
        "Expo Push Token hanya tersedia di perangkat fisik Android atau iOS, bukan emulator.",
    };
  }

  const existing = await getPermissionsAsync();
  let finalStatus = existing.status;

  if (finalStatus !== "granted") {
    const requested = await requestPermissionsAsync();
    finalStatus = requested.status;
  }

  if (finalStatus !== "granted") {
    return {
      token: null,
      status: "denied",
      message:
        "Izin notifikasi ditolak. Aktifkan izin notifikasi KosMate di pengaturan perangkat lalu coba ulang.",
    };
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    return {
      token: null,
      status: "error",
      message: "EAS projectId belum ditemukan di app.json.",
    };
  }

  try {
    const response = await getExpoPushTokenAsync({ projectId });
    return {
      token: response.data,
      status: "granted",
      message: "Token siap dipakai di Expo Push Notification Tool.",
    };
  } catch (error) {
    return {
      token: null,
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "Gagal mengambil Expo Push Token.",
    };
  }
}

export async function sendInstantKosAlert(options?: {
  title?: string;
  body?: string;
  screen?: AllowedNotificationRoute;
}): Promise<string> {
  const permission = await ensureLocalNotificationPermissionAsync();
  if (!permission.granted) {
    throw new Error(permission.message);
  }

  return scheduleNotificationAsync({
    content: {
      title: options?.title ?? "Info Kuliner KosMate",
      body:
        options?.body ?? "Cek rekomendasi makanan hemat sekitar kos hari ini.",
      sound: "default",
      data: { screen: options?.screen ?? "/food" },
    },
    trigger: null,
  });
}

export async function scheduleKosReminder(options: {
  title: string;
  body: string;
  seconds: number;
  screen?: AllowedNotificationRoute;
  extraData?: Record<string, unknown>;
}): Promise<string> {
  const permission = await ensureLocalNotificationPermissionAsync();
  if (!permission.granted) {
    throw new Error(permission.message);
  }

  return scheduleNotificationAsync({
    content: {
      title: options.title,
      body: options.body,
      sound: "default",
      data: {
        ...(options.extraData ?? {}),
        screen: options.screen ?? "/notes",
      },
    },
    trigger: {
      type: SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: options.seconds,
      repeats: false,
      ...(Platform.OS === "android" ? { channelId: DEFAULT_CHANNEL_ID } : {}),
    },
  });
}

export async function scheduleDailyLunchReminder(
  hour = 12,
  minute = 0,
): Promise<string> {
  const permission = await ensureLocalNotificationPermissionAsync();
  if (!permission.granted) {
    throw new Error(permission.message);
  }

  return scheduleNotificationAsync({
    content: {
      title: "Waktunya Makan Siang",
      body: "Bingung makan apa hari ini? Buka daftar kuliner mahasiswa terdekat di KosMate.",
      sound: "default",
      data: {
        screen: "/food",
        kind: "daily-lunch",
      },
    },
    trigger: {
      type: SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      ...(Platform.OS === "android" ? { channelId: DEFAULT_CHANNEL_ID } : {}),
    },
  });
}

export async function cancelReminderById(identifier: string): Promise<void> {
  if (Platform.OS === "web") return;
  await cancelScheduledNotificationAsync(identifier);
}

export async function cancelAllKosReminders(): Promise<void> {
  if (Platform.OS === "web") return;
  await cancelAllScheduledNotificationsAsync();
}

export async function getScheduledKosReminders(): Promise<
  NotificationRequest[]
> {
  if (Platform.OS === "web") return [];
  return getAllScheduledNotificationsAsync();
}
