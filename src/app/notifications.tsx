import { KosTheme } from "@/constants/theme";
import {
  cancelAllKosReminders,
  cancelReminderById,
  getScheduledKosReminders,
  type PushRegistrationStatus,
  type ReceivedNotificationRecord,
  registerForPushNotificationsAsync,
  resolveNotificationRoute,
  scheduleDailyLunchReminder,
  scheduleKosReminder,
  sendInstantKosAlert,
} from "@/services/notificationService";
import * as Clipboard from "expo-clipboard";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ActionFeedback = {
  tone: "success" | "error";
  text: string;
};

type RoutingExample = {
  payload: string;
  label: string;
};

const SAMPLE_JSON_PAYLOAD = '{"screen": "/food"}';

const ROUTING_EXAMPLES: RoutingExample[] = [
  { payload: '{"screen": "/food"}', label: "Kuliner Mahasiswa" },
  { payload: '{"screen": "/shopping"}', label: "Belanja Kebutuhan" },
  { payload: '{"screen": "/notes"}', label: "Catatan Pribadi" },
  { payload: '{"screen": "/notifications"}', label: "Notifikasi KosMate" },
];

const TOKEN_STATUS_LABEL: Record<PushRegistrationStatus, string> = {
  granted: "Aktif",
  denied: "Ditolak",
  unsupported: "Tidak Didukung",
  error: "Gagal",
};

function findDailyLunchReminderId(
  items: Notifications.NotificationRequest[],
): string | null {
  const match = items.find((item) => {
    const data = item.content.data as Record<string, unknown> | undefined;
    return data?.kind === "daily-lunch";
  });
  return match?.identifier ?? null;
}

export default function NotificationsScreen() {
  const router = useRouter();

  const [tokenLoading, setTokenLoading] = useState(true);
  const [tokenStatus, setTokenStatus] =
    useState<PushRegistrationStatus>("unsupported");
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [tokenMessage, setTokenMessage] = useState("");
  const [tokenCopied, setTokenCopied] = useState(false);
  const [jsonCopied, setJsonCopied] = useState(false);

  const [scheduledCount, setScheduledCount] = useState(0);
  const [timerId, setTimerId] = useState<string | null>(null);
  const [dailyReminderId, setDailyReminderId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);

  const [lastReceived, setLastReceived] =
    useState<ReceivedNotificationRecord | null>(null);

  const timerCleanupRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tokenCopiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const jsonCopiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const refreshScheduledState = useCallback(async () => {
    const items = await getScheduledKosReminders();
    setScheduledCount(items.length);
    setDailyReminderId(findDailyLunchReminderId(items));
  }, []);

  const loadPushToken = useCallback(async () => {
    setTokenLoading(true);
    try {
      const result = await registerForPushNotificationsAsync();
      setExpoPushToken(result.token);
      setTokenStatus(result.status);
      setTokenMessage(result.message);
    } catch (error) {
      setExpoPushToken(null);
      setTokenStatus("error");
      setTokenMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kendala saat mengambil token.",
      );
    } finally {
      setTokenLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const [result, items] = await Promise.all([
          registerForPushNotificationsAsync(),
          getScheduledKosReminders(),
        ]);
        if (!active) return;

        setExpoPushToken(result.token);
        setTokenStatus(result.status);
        setTokenMessage(result.message);
        setScheduledCount(items.length);
        setDailyReminderId(findDailyLunchReminderId(items));
      } catch (error) {
        if (!active) return;
        setExpoPushToken(null);
        setTokenStatus("error");
        setTokenMessage(
          error instanceof Error
            ? error.message
            : "Terjadi kendala saat memuat status notifikasi.",
        );
      } finally {
        if (active) {
          setTokenLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;

    const subscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const rawData = (notification.request.content.data ?? {}) as Record<
          string,
          unknown
        >;
        setLastReceived({
          id: notification.request.identifier,
          title: notification.request.content.title ?? "(Tanpa judul)",
          body: notification.request.content.body ?? "(Tanpa isi pesan)",
          targetRoute: resolveNotificationRoute(rawData),
          rawData,
          receivedAt: new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
        });
      },
    );

    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (timerCleanupRef.current) {
        clearTimeout(timerCleanupRef.current);
      }
      if (tokenCopiedTimeoutRef.current) {
        clearTimeout(tokenCopiedTimeoutRef.current);
      }
      if (jsonCopiedTimeoutRef.current) {
        clearTimeout(jsonCopiedTimeoutRef.current);
      }
    };
  }, []);

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }

  async function handleCopyToken() {
    if (!expoPushToken) return;
    await Clipboard.setStringAsync(expoPushToken);
    setTokenCopied(true);
    setFeedback({
      tone: "success",
      text: "Expo Push Token disalin ke clipboard.",
    });

    if (tokenCopiedTimeoutRef.current) {
      clearTimeout(tokenCopiedTimeoutRef.current);
    }
    tokenCopiedTimeoutRef.current = setTimeout(() => {
      setTokenCopied(false);
    }, 2500);
  }

  async function handleCopySampleJson() {
    await Clipboard.setStringAsync(SAMPLE_JSON_PAYLOAD);
    setJsonCopied(true);

    if (jsonCopiedTimeoutRef.current) {
      clearTimeout(jsonCopiedTimeoutRef.current);
    }
    jsonCopiedTimeoutRef.current = setTimeout(() => {
      setJsonCopied(false);
    }, 2500);
  }

  async function handleSendInstant() {
    setBusyAction("instant");
    setFeedback(null);
    try {
      await sendInstantKosAlert({ screen: "/food" });
      setFeedback({
        tone: "success",
        text: "Notifikasi instan dikirim. Ketuk banner untuk membuka halaman Kuliner.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal mengirim notifikasi instan.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleScheduleTimer() {
    setBusyAction("timer");
    setFeedback(null);
    try {
      const id = await scheduleKosReminder({
        title: "Pengingat KosMate",
        body: "Waktunya cek catatan dan kebutuhan kos hari ini.",
        seconds: 5,
        screen: "/notes",
      });
      setTimerId(id);
      await refreshScheduledState();
      setFeedback({
        tone: "success",
        text: "Timer 5 detik aktif. Tutup atau biarkan aplikasi terbuka untuk menguji banner.",
      });

      if (timerCleanupRef.current) {
        clearTimeout(timerCleanupRef.current);
      }
      timerCleanupRef.current = setTimeout(() => {
        setTimerId(null);
        void refreshScheduledState();
      }, 5500);
    } catch (error) {
      setFeedback({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal menjadwalkan pengingat 5 detik.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCancelTimer() {
    if (!timerId) return;
    setBusyAction("cancel-timer");
    setFeedback(null);
    try {
      await cancelReminderById(timerId);
      if (timerCleanupRef.current) {
        clearTimeout(timerCleanupRef.current);
        timerCleanupRef.current = null;
      }
      setTimerId(null);
      await refreshScheduledState();
      setFeedback({
        tone: "success",
        text: "Timer 5 detik dibatalkan.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        text:
          error instanceof Error ? error.message : "Gagal membatalkan timer.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleEnableDailyLunch() {
    setBusyAction("daily");
    setFeedback(null);
    try {
      const id = await scheduleDailyLunchReminder(12, 0);
      setDailyReminderId(id);
      await refreshScheduledState();
      setFeedback({
        tone: "success",
        text: "Pengingat makan siang harian aktif untuk pukul 12:00.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal mengaktifkan pengingat makan siang harian.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDisableDailyLunch() {
    if (!dailyReminderId) return;
    setBusyAction("cancel-daily");
    setFeedback(null);
    try {
      await cancelReminderById(dailyReminderId);
      setDailyReminderId(null);
      await refreshScheduledState();
      setFeedback({
        tone: "success",
        text: "Pengingat makan siang harian dimatikan.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal mematikan pengingat makan siang harian.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCancelAllSchedules() {
    setBusyAction("cancel-all");
    setFeedback(null);
    try {
      await cancelAllKosReminders();
      if (timerCleanupRef.current) {
        clearTimeout(timerCleanupRef.current);
        timerCleanupRef.current = null;
      }
      setTimerId(null);
      setDailyReminderId(null);
      await refreshScheduledState();
      setFeedback({
        tone: "success",
        text: "Semua jadwal notifikasi lokal telah dibatalkan.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal membatalkan semua jadwal.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  const badgeLabel = tokenLoading ? "Memuat" : TOKEN_STATUS_LABEL[tokenStatus];
  const isTokenGranted = !tokenLoading && tokenStatus === "granted";
  const isTokenErrorOrDenied =
    !tokenLoading && (tokenStatus === "denied" || tokenStatus === "error");

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali ke halaman sebelumnya"
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
          onPress={handleBack}
        >
          <Text style={styles.backButtonText}>Kembali</Text>
        </Pressable>

        <View style={styles.headerBlock}>
          <Text style={styles.heading}>Notifikasi KosMate</Text>
          <Text style={styles.subtitle}>
            Kelola pengingat lokal anak kos dan uji pengiriman push notification
            melalui token perangkat.
          </Text>
        </View>

        <View style={styles.tokenCard}>
          <View style={styles.tokenHeaderRow}>
            <Text style={styles.tokenCardTitle}>Expo Push Token</Text>
            <View
              style={[
                styles.statusBadge,
                isTokenGranted && styles.statusBadgeGranted,
                isTokenErrorOrDenied && styles.statusBadgeError,
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  isTokenGranted && styles.statusBadgeTextGranted,
                  isTokenErrorOrDenied && styles.statusBadgeTextError,
                ]}
              >
                {badgeLabel}
              </Text>
            </View>
          </View>

          {tokenLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator
                size="small"
                color={KosTheme.colors.primary}
              />
              <Text style={styles.loadingText}>
                Meminta izin dan mengambil Expo Push Token...
              </Text>
            </View>
          ) : expoPushToken ? (
            <View style={styles.tokenBody}>
              <View style={styles.tokenValueBox}>
                <Text selectable style={styles.tokenValue}>
                  {expoPushToken}
                </Text>
              </View>
              <Text style={styles.helperText}>{tokenMessage}</Text>
              <View style={styles.tokenActionRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Salin Expo Push Token ke clipboard"
                  style={({ pressed }) => [
                    styles.primaryButton,
                    styles.flexButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={handleCopyToken}
                >
                  <Text style={styles.primaryButtonText}>
                    {tokenCopied ? "Tersalin ke Clipboard" : "Salin Token"}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Muat ulang Expo Push Token"
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={loadPushToken}
                >
                  <Text style={styles.secondaryButtonText}>Muat Ulang</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.tokenBody}>
              <Text style={styles.errorMessage}>{tokenMessage}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Coba ambil ulang Expo Push Token"
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.selfStartButton,
                  pressed && styles.pressed,
                ]}
                onPress={loadPushToken}
              >
                <Text style={styles.secondaryButtonText}>Coba Ambil Ulang</Text>
              </Pressable>
            </View>
          )}
        </View>

        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Pengingat Lokal</Text>
            <Text style={styles.scheduleMeta}>
              Jadwal aktif di perangkat: {scheduledCount}
            </Text>
          </View>

          {feedback ? (
            <View
              style={[
                styles.feedbackBox,
                feedback.tone === "success"
                  ? styles.feedbackSuccess
                  : styles.feedbackError,
              ]}
            >
              <Text
                style={[
                  styles.feedbackText,
                  feedback.tone === "success"
                    ? styles.feedbackTextSuccess
                    : styles.feedbackTextError,
                ]}
              >
                {feedback.tone === "success" ? "Berhasil: " : "Gagal: "}
                {feedback.text}
              </Text>
            </View>
          ) : null}

          <View style={styles.actionList}>
            <View style={styles.actionRowItem}>
              <View style={styles.actionTextGroup}>
                <Text style={styles.rowTitle}>Uji Notifikasi Instan</Text>
                <Text style={styles.rowDescription}>
                  Kirim info kuliner sekitar kos sekarang. Mengetuk banner
                  membuka halaman Kuliner.
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Kirim notifikasi instan info kuliner"
                accessibilityState={{ disabled: busyAction !== null }}
                disabled={busyAction !== null}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.rowButton,
                  busyAction !== null && styles.disabledControl,
                  pressed && styles.pressed,
                ]}
                onPress={handleSendInstant}
              >
                {busyAction === "instant" ? (
                  <ActivityIndicator
                    size="small"
                    color={KosTheme.colors.primaryText}
                  />
                ) : (
                  <Text style={styles.primaryButtonText}>Kirim Sekarang</Text>
                )}
              </Pressable>
            </View>

            <View style={styles.hairline} />

            <View style={styles.actionRowItem}>
              <View style={styles.actionTextGroup}>
                <Text style={styles.rowTitle}>Pengingat Timer 5 Detik</Text>
                <Text style={styles.rowDescription}>
                  Uji pengingat tugas atau kebutuhan kos yang muncul 5 detik
                  kemudian dan membuka Catatan.
                </Text>
                {timerId ? (
                  <Text style={styles.activeStatusText}>
                    Aktif: notifikasi muncul dalam 5 detik.
                  </Text>
                ) : null}
              </View>
              {timerId ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Batalkan timer pengingat 5 detik"
                  accessibilityState={{ disabled: busyAction !== null }}
                  disabled={busyAction !== null}
                  style={({ pressed }) => [
                    styles.dangerButton,
                    styles.rowButton,
                    busyAction !== null && styles.disabledControl,
                    pressed && styles.pressed,
                  ]}
                  onPress={handleCancelTimer}
                >
                  {busyAction === "cancel-timer" ? (
                    <ActivityIndicator
                      size="small"
                      color={KosTheme.colors.danger}
                    />
                  ) : (
                    <Text style={styles.dangerButtonText}>Batalkan Timer</Text>
                  )}
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Jadwalkan pengingat 5 detik"
                  accessibilityState={{ disabled: busyAction !== null }}
                  disabled={busyAction !== null}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    styles.rowButton,
                    busyAction !== null && styles.disabledControl,
                    pressed && styles.pressed,
                  ]}
                  onPress={handleScheduleTimer}
                >
                  {busyAction === "timer" ? (
                    <ActivityIndicator
                      size="small"
                      color={KosTheme.colors.text}
                    />
                  ) : (
                    <Text style={styles.secondaryButtonText}>
                      Jadwalkan 5 Detik
                    </Text>
                  )}
                </Pressable>
              )}
            </View>

            <View style={styles.hairline} />

            <View style={styles.actionRowItem}>
              <View style={styles.actionTextGroup}>
                <Text style={styles.rowTitle}>
                  Pengingat Makan Siang Harian (12:00)
                </Text>
                <Text style={styles.rowDescription}>
                  Jadwal berulang setiap pukul 12:00 yang mengarahkan ke daftar
                  Kuliner Mahasiswa.
                </Text>
                {dailyReminderId ? (
                  <Text style={styles.activeStatusText}>
                    Aktif setiap hari pukul 12:00.
                  </Text>
                ) : null}
              </View>
              {dailyReminderId ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Matikan jadwal pengingat makan siang harian"
                  accessibilityState={{ disabled: busyAction !== null }}
                  disabled={busyAction !== null}
                  style={({ pressed }) => [
                    styles.dangerButton,
                    styles.rowButton,
                    busyAction !== null && styles.disabledControl,
                    pressed && styles.pressed,
                  ]}
                  onPress={handleDisableDailyLunch}
                >
                  {busyAction === "cancel-daily" ? (
                    <ActivityIndicator
                      size="small"
                      color={KosTheme.colors.danger}
                    />
                  ) : (
                    <Text style={styles.dangerButtonText}>Matikan Jadwal</Text>
                  )}
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Aktifkan pengingat makan siang pukul 12:00"
                  accessibilityState={{ disabled: busyAction !== null }}
                  disabled={busyAction !== null}
                  style={({ pressed }) => [
                    styles.accentButton,
                    styles.rowButton,
                    busyAction !== null && styles.disabledControl,
                    pressed && styles.pressed,
                  ]}
                  onPress={handleEnableDailyLunch}
                >
                  {busyAction === "daily" ? (
                    <ActivityIndicator
                      size="small"
                      color={KosTheme.colors.primaryText}
                    />
                  ) : (
                    <Text style={styles.accentButtonText}>Aktifkan 12:00</Text>
                  )}
                </Pressable>
              )}
            </View>
          </View>

          {scheduledCount > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Batalkan semua jadwal notifikasi lokal"
              accessibilityState={{ disabled: busyAction !== null }}
              disabled={busyAction !== null}
              style={({ pressed }) => [
                styles.dangerButton,
                busyAction !== null && styles.disabledControl,
                pressed && styles.pressed,
              ]}
              onPress={handleCancelAllSchedules}
            >
              {busyAction === "cancel-all" ? (
                <ActivityIndicator
                  size="small"
                  color={KosTheme.colors.danger}
                />
              ) : (
                <Text style={styles.dangerButtonText}>
                  Batalkan Semua Jadwal ({scheduledCount})
                </Text>
              )}
            </Pressable>
          ) : null}
        </View>

        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>
            Notifikasi Masuk & Uji Routing
          </Text>

          <View style={styles.diagnosticCard}>
            <Text style={styles.panelSubheading}>
              Notifikasi Terakhir (Sesi Ini)
            </Text>
            {lastReceived ? (
              <View style={styles.receivedContent}>
                <Text style={styles.receivedTitle}>{lastReceived.title}</Text>
                <Text style={styles.rowDescription}>{lastReceived.body}</Text>
                <Text style={styles.metaText}>
                  Diterima: {lastReceived.receivedAt} | Tujuan route:{" "}
                  {lastReceived.targetRoute}
                </Text>
                <View style={styles.codeBox}>
                  <Text selectable style={styles.codeText}>
                    {JSON.stringify(lastReceived.rawData, null, 2)}
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={styles.emptyText}>
                Belum ada notifikasi masuk di sesi ini. Tekan Kirim Sekarang di
                atas atau kirim dari Expo Push Tool untuk melihat isi payload.
              </Text>
            )}
          </View>

          <View style={styles.diagnosticCard}>
            <View style={styles.payloadHeaderRow}>
              <Text style={styles.panelSubheading}>
                Daftar Payload Routing (Expo Push Tool)
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Salin contoh JSON payload untuk Expo Push Tool"
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.compactButton,
                  pressed && styles.pressed,
                ]}
                onPress={handleCopySampleJson}
              >
                <Text style={styles.secondaryButtonText}>
                  {jsonCopied ? "JSON Tersalin" : "Salin Contoh JSON"}
                </Text>
              </Pressable>
            </View>

            <View style={styles.routeTable}>
              {ROUTING_EXAMPLES.map((example) => (
                <View key={example.payload} style={styles.routeRow}>
                  <Text selectable style={styles.routePayload}>
                    {example.payload}
                  </Text>
                  <Text style={styles.routeLabel}>{example.label}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.helperText}>
              Payload tanpa field screen atau dengan nilai di luar daftar
              diarahkan ke Beranda (/).
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: KosTheme.colors.bg,
  },
  container: {
    flex: 1,
    backgroundColor: KosTheme.colors.bg,
  },
  scrollContent: {
    padding: KosTheme.spacing.lg,
    paddingBottom: 40,
    gap: KosTheme.spacing.xl,
  },
  backButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderRadius: KosTheme.radius.sm,
    borderWidth: 1,
    borderColor: "#64748B",
  },
  backButtonText: {
    color: KosTheme.colors.primary,
    fontSize: 15,
    fontWeight: "bold",
  },
  headerBlock: {
    gap: 6,
  },
  heading: {
    fontSize: 26,
    fontWeight: "bold",
    color: KosTheme.colors.primary,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: KosTheme.colors.textMuted,
  },
  tokenCard: {
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderRadius: KosTheme.radius.lg,
    borderWidth: 1,
    borderColor: KosTheme.colors.primary,
    padding: KosTheme.spacing.lg,
    gap: 12,
  },
  tokenHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  tokenCardTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: KosTheme.colors.text,
    flexShrink: 1,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: KosTheme.radius.sm,
    backgroundColor: KosTheme.colors.surface,
    borderWidth: 1,
    borderColor: "#64748B",
  },
  statusBadgeGranted: {
    backgroundColor: KosTheme.colors.accentSoft,
    borderColor: KosTheme.colors.accent,
  },
  statusBadgeError: {
    backgroundColor: KosTheme.colors.dangerSoft,
    borderColor: KosTheme.colors.danger,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "bold",
    color: KosTheme.colors.textMuted,
  },
  statusBadgeTextGranted: {
    color: "#5EEAD4",
  },
  statusBadgeTextError: {
    color: "#FCA5A5",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  loadingText: {
    fontSize: 14,
    color: KosTheme.colors.textMuted,
    flex: 1,
  },
  tokenBody: {
    gap: 10,
  },
  tokenValueBox: {
    backgroundColor: KosTheme.colors.bg,
    borderRadius: KosTheme.radius.sm,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: 12,
  },
  tokenValue: {
    fontFamily: Platform.select({
      ios: "Menlo",
      android: "monospace",
      default: "monospace",
    }),
    fontSize: 13,
    lineHeight: 19,
    color: KosTheme.colors.text,
  },
  tokenActionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  flexButton: {
    flex: 1,
    minWidth: 150,
  },
  selfStartButton: {
    alignSelf: "flex-start",
  },
  helperText: {
    fontSize: 13,
    lineHeight: 19,
    color: KosTheme.colors.textMuted,
  },
  errorMessage: {
    fontSize: 14,
    lineHeight: 20,
    color: KosTheme.colors.danger,
  },
  sectionBlock: {
    gap: 12,
  },
  sectionHeaderRow: {
    gap: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: KosTheme.colors.text,
  },
  scheduleMeta: {
    fontSize: 13,
    color: KosTheme.colors.textMuted,
  },
  feedbackBox: {
    borderRadius: KosTheme.radius.sm,
    borderWidth: 1,
    padding: 12,
  },
  feedbackSuccess: {
    backgroundColor: KosTheme.colors.accentSoft,
    borderColor: KosTheme.colors.accent,
  },
  feedbackError: {
    backgroundColor: KosTheme.colors.dangerSoft,
    borderColor: KosTheme.colors.danger,
  },
  feedbackText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  feedbackTextSuccess: {
    color: "#5EEAD4",
  },
  feedbackTextError: {
    color: "#FCA5A5",
  },
  actionList: {
    backgroundColor: KosTheme.colors.surface,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    overflow: "hidden",
  },
  actionRowItem: {
    padding: KosTheme.spacing.md,
    gap: 12,
  },
  actionTextGroup: {
    gap: 4,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: KosTheme.colors.text,
  },
  rowDescription: {
    fontSize: 13,
    lineHeight: 19,
    color: KosTheme.colors.textMuted,
  },
  activeStatusText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#5EEAD4",
    marginTop: 2,
  },
  rowButton: {
    alignSelf: "flex-start",
    minWidth: 164,
  },
  hairline: {
    height: 1,
    backgroundColor: KosTheme.colors.border,
  },
  primaryButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: KosTheme.radius.sm,
    backgroundColor: KosTheme.colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: "bold",
    color: KosTheme.colors.primaryText,
  },
  secondaryButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: KosTheme.radius.sm,
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: "#64748B",
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: KosTheme.colors.text,
  },
  accentButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: KosTheme.radius.sm,
    backgroundColor: KosTheme.colors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  accentButtonText: {
    fontSize: 14,
    fontWeight: "bold",
    color: KosTheme.colors.primaryText,
  },
  dangerButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: KosTheme.radius.sm,
    backgroundColor: KosTheme.colors.dangerSoft,
    borderWidth: 1,
    borderColor: KosTheme.colors.danger,
    justifyContent: "center",
    alignItems: "center",
  },
  dangerButtonText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#FCA5A5",
  },
  compactButton: {
    paddingHorizontal: 12,
  },
  diagnosticCard: {
    backgroundColor: KosTheme.colors.surface,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.md,
    gap: 10,
  },
  panelSubheading: {
    fontSize: 15,
    fontWeight: "bold",
    color: KosTheme.colors.text,
    flexShrink: 1,
  },
  receivedContent: {
    gap: 6,
  },
  receivedTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: KosTheme.colors.primary,
  },
  metaText: {
    fontSize: 12,
    color: KosTheme.colors.textMuted,
  },
  codeBox: {
    backgroundColor: KosTheme.colors.bg,
    borderRadius: KosTheme.radius.sm,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: 10,
    marginTop: 2,
  },
  codeText: {
    fontFamily: Platform.select({
      ios: "Menlo",
      android: "monospace",
      default: "monospace",
    }),
    fontSize: 12,
    lineHeight: 18,
    color: KosTheme.colors.text,
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
    color: KosTheme.colors.textMuted,
  },
  payloadHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },
  routeTable: {
    borderRadius: KosTheme.radius.sm,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    backgroundColor: KosTheme.colors.bg,
    overflow: "hidden",
  },
  routeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: KosTheme.colors.border,
  },
  routePayload: {
    fontFamily: Platform.select({
      ios: "Menlo",
      android: "monospace",
      default: "monospace",
    }),
    fontSize: 12,
    color: KosTheme.colors.primary,
  },
  routeLabel: {
    fontSize: 12,
    color: KosTheme.colors.textMuted,
  },
  disabledControl: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.8,
  },
});
