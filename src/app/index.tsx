import { KosTheme } from "@/constants/theme";
import { type Href, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [notesCount, setNotesCount] = useState<number | null>(null);
  const [foodsCount, setFoodsCount] = useState<number | null>(null);
  const [shopsCount, setShopsCount] = useState<number | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);

  const displayName = user?.email ? user.email.split("@")[0] : "Anak Kos";

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const [notesRes, foodsRes, shopsRes] = await Promise.all([
        user
          ? supabase
              .from("notes")
              .select("id", { count: "exact", head: true })
              .eq("user_id", user.id)
          : Promise.resolve({ count: 0, error: null }),
        supabase
          .from("food_places")
          .select("id", { count: "exact", head: true }),
        supabase
          .from("shopping_places")
          .select("id", { count: "exact", head: true }),
      ]);

      setNotesCount(notesRes.error ? 0 : (notesRes.count ?? 0));
      setFoodsCount(foodsRes.error ? 0 : (foodsRes.count ?? 0));
      setShopsCount(shopsRes.error ? 0 : (shopsRes.count ?? 0));
    } catch (error) {
      console.error("Gagal memuat ringkasan beranda:", error);
    } finally {
      setLoadingSummary(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadSummary();
    }, [loadSummary]),
  );

  // Fungsi Logout
  async function handleLogout() {
    if (Platform.OS === "web") {
      const confirmed = window.confirm(
        "Apakah kamu yakin ingin keluar dari akun?",
      );
      if (!confirmed) return;
      await processLogout();
      return;
    }

    Alert.alert(
      "Konfirmasi Logout",
      "Apakah kamu yakin ingin keluar dari akun?",
      [
        { text: "Batal", style: "cancel" },
        { text: "Keluar", style: "destructive", onPress: processLogout },
      ],
    );
  }

  async function processLogout() {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        if (Platform.OS === "web") {
          window.alert("Logout gagal: " + error.message);
        } else {
          Alert.alert("Logout Gagal", error.message);
        }
      }
    } catch (error) {
      console.error("Kesalahan Logout:", error);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>KosMate</Text>
            <Text style={styles.logoSubtitle}>Asisten Harian Anak Kos</Text>
          </View>

          <Pressable
            onPress={handleLogout}
            style={({ pressed }) => [
              styles.logoutButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.logoutText}>Keluar</Text>
          </Pressable>
        </View>

        {/* KARTU SAPAAN & RINGKASAN */}
        <View style={styles.summaryCard}>
          <Text style={styles.greetingTitle}>Halo, {displayName}</Text>
          <Text style={styles.greetingSubtitle}>
            Pantau catatan kos dan temukan kuliner hemat sekitar kampus dalam
            satu tempat.
          </Text>

          <View style={styles.statsRow}>
            <Pressable
              onPress={() => router.push("/notes")}
              style={({ pressed }) => [
                styles.statBox,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.statLabel}>Catatan</Text>
              {loadingSummary ? (
                <ActivityIndicator
                  size="small"
                  color={KosTheme.colors.primary}
                  style={styles.statLoader}
                />
              ) : (
                <Text style={styles.statValue}>{notesCount ?? 0}</Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => router.push("/food")}
              style={({ pressed }) => [
                styles.statBox,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.statLabel}>Kuliner</Text>
              {loadingSummary ? (
                <ActivityIndicator
                  size="small"
                  color={KosTheme.colors.accent}
                  style={styles.statLoader}
                />
              ) : (
                <Text style={[styles.statValue, styles.statValueAccent]}>
                  {foodsCount ?? 0}
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => router.push("/shopping")}
              style={({ pressed }) => [
                styles.statBox,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.statLabel}>Belanja</Text>
              {loadingSummary ? (
                <ActivityIndicator
                  size="small"
                  color={KosTheme.colors.primary}
                  style={styles.statLoader}
                />
              ) : (
                <Text style={styles.statValue}>{shopsCount ?? 0}</Text>
              )}
            </Pressable>
          </View>
        </View>

        {/* MENU UTAMA */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Menu Utama</Text>
          <Text style={styles.sectionSubtitle}>
            Pilih layanan yang ingin kamu gunakan hari ini.
          </Text>
        </View>

        <View style={styles.menuList}>
          <Pressable
            onPress={() => router.push("/food")}
            style={({ pressed }) => [
              styles.menuCard,
              pressed && styles.cardPressed,
            ]}
          >
            <View style={[styles.menuIconBox, styles.menuIconAccent]}>
              <Text style={styles.menuIcon}>🍜</Text>
            </View>

            <View style={styles.menuInfo}>
              <Text style={styles.menuTitle}>Kuliner Mahasiswa</Text>
              <Text style={styles.menuDescription}>
                Cari makanan hemat dan lihat detail tempat kuliner sekitar kos.
              </Text>
            </View>

            <Text style={styles.menuArrow}>›</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/shopping")}
            style={({ pressed }) => [
              styles.menuCard,
              pressed && styles.cardPressed,
            ]}
          >
            <View style={[styles.menuIconBox, styles.menuIconPrimary]}>
              <Text style={styles.menuIcon}>🛒</Text>
            </View>

            <View style={styles.menuInfo}>
              <Text style={styles.menuTitle}>Belanja Kebutuhan Mahasiswa</Text>
              <Text style={styles.menuDescription}>
                Temukan swalayan, minimarket, dan toko kebutuhan kos sekitar
                kampus.
              </Text>
            </View>

            <Text style={styles.menuArrow}>›</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/notes")}
            style={({ pressed }) => [
              styles.menuCard,
              pressed && styles.cardPressed,
            ]}
          >
            <View style={[styles.menuIconBox, styles.menuIconPrimary]}>
              <Text style={styles.menuIcon}>📝</Text>
            </View>

            <View style={styles.menuInfo}>
              <Text style={styles.menuTitle}>Catatan Pribadi</Text>
              <Text style={styles.menuDescription}>
                Kelola daftar kebutuhan, pengingat, dan catatan harian kos.
              </Text>
            </View>

            <Text style={styles.menuArrow}>›</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buka Notifikasi dan Pengingat KosMate"
          onPress={() => router.push("/notifications" as Href)}
          style={({ pressed }) => [
            styles.notificationCard,
            pressed && styles.cardPressed,
          ]}
        >
          <View style={styles.notificationCopy}>
            <Text style={styles.notificationTitle}>
              Notifikasi & Pengingat Kos
            </Text>
            <Text style={styles.notificationDescription}>
              Atur pengingat harian anak kos, uji notifikasi terjadwal, dan
              salin Expo Push Token perangkat.
            </Text>
          </View>

          <View style={styles.notificationAction}>
            <Text style={styles.notificationActionText}>Kelola Notifikasi</Text>
          </View>
        </Pressable>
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
    paddingBottom: 36,
    gap: KosTheme.spacing.lg,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logo: {
    fontSize: 28,
    fontWeight: "bold",
    color: KosTheme.colors.primary,
  },
  logoSubtitle: {
    fontSize: 13,
    color: KosTheme.colors.textMuted,
    marginTop: 2,
  },
  logoutButton: {
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: KosTheme.radius.sm,
  },
  logoutText: {
    color: KosTheme.colors.primary,
    fontWeight: "bold",
    fontSize: 14,
  },
  summaryCard: {
    backgroundColor: KosTheme.colors.surface,
    borderRadius: KosTheme.radius.lg,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.lg,
  },
  greetingTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: KosTheme.colors.text,
  },
  greetingSubtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: KosTheme.colors.textMuted,
  },
  statsRow: {
    flexDirection: "row",
    gap: KosTheme.spacing.sm,
    marginTop: KosTheme.spacing.md,
  },
  statBox: {
    flex: 1,
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: 12,
  },
  statLabel: {
    fontSize: 12,
    color: KosTheme.colors.textMuted,
    fontWeight: "600",
  },
  statValue: {
    marginTop: 6,
    fontSize: 24,
    fontWeight: "bold",
    color: KosTheme.colors.primary,
  },
  statValueAccent: {
    color: KosTheme.colors.accent,
  },
  statLoader: {
    marginTop: 10,
    alignSelf: "flex-start",
  },
  sectionHeader: {
    gap: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: KosTheme.colors.text,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: KosTheme.colors.textMuted,
  },
  menuList: {
    gap: KosTheme.spacing.sm,
  },
  menuCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: KosTheme.colors.surface,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.md,
    gap: 14,
  },
  menuIconBox: {
    width: 50,
    height: 50,
    borderRadius: KosTheme.radius.md,
    justifyContent: "center",
    alignItems: "center",
  },
  menuIconPrimary: {
    backgroundColor: KosTheme.colors.primarySoft,
  },
  menuIconAccent: {
    backgroundColor: KosTheme.colors.accentSoft,
  },
  menuIcon: {
    fontSize: 24,
  },
  menuInfo: {
    flex: 1,
    gap: 4,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: KosTheme.colors.text,
  },
  menuDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: KosTheme.colors.textMuted,
  },
  menuArrow: {
    fontSize: 24,
    color: KosTheme.colors.primary,
    fontWeight: "bold",
  },
  notificationCard: {
    backgroundColor: KosTheme.colors.surface,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.md,
    gap: 12,
  },
  notificationCopy: {
    gap: 6,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: KosTheme.colors.text,
  },
  notificationDescription: {
    fontSize: 13,
    lineHeight: 19,
    color: KosTheme.colors.textMuted,
  },
  notificationAction: {
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: KosTheme.radius.sm,
    backgroundColor: KosTheme.colors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  notificationActionText: {
    fontSize: 14,
    fontWeight: "bold",
    color: KosTheme.colors.primaryText,
  },
  pressed: {
    opacity: 0.8,
  },
  cardPressed: {
    opacity: 0.85,
    borderColor: KosTheme.colors.primary,
  },
});
