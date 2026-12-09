import { KosTheme } from "@/constants/theme";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ShopDetailScreen() {
  const router = useRouter();

  const { name, category, description, opening_hours, price_range, address } =
    useLocalSearchParams<{
      id?: string;
      name?: string;
      category?: string;
      description?: string;
      opening_hours?: string;
      price_range?: string;
      address?: string;
    }>();

  const [isVisited, setIsVisited] = useState(false);

  const placeName = name ?? "Detail Tempat Belanja";
  const placeCategory = category ?? "Belanja";
  const placeOpeningHours =
    opening_hours && opening_hours.trim().length > 0
      ? opening_hours
      : "Jam operasional belum tersedia";
  const placePriceRange =
    price_range && price_range.trim().length > 0
      ? price_range
      : "Kisaran harga belum tersedia";
  const placeDescription =
    description && description.trim().length > 0
      ? description
      : "Belum ada deskripsi untuk tempat belanja ini.";
  const placeAddress = address ?? "Alamat belum tersedia";

  useEffect(() => {
    console.log(
      isVisited
        ? `${placeName} ditandai pernah dikunjungi`
        : `${placeName} belum dikunjungi`,
    );
  }, [isVisited, placeName]);

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/shopping");
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* BACK */}
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
          onPress={handleBack}
        >
          <Text style={styles.backButtonText}>‹ Kembali</Text>
        </Pressable>

        {/* KARTU DETAIL UTAMA */}
        <View style={styles.detailCard}>
          <View style={styles.topRow}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{placeCategory}</Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                isVisited ? styles.statusBadgeVisited : styles.statusBadgePending,
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  isVisited
                    ? styles.statusBadgeTextVisited
                    : styles.statusBadgeTextPending,
                ]}
              >
                {isVisited ? "Pernah Dikunjungi" : "Belum Dikunjungi"}
              </Text>
            </View>
          </View>

          <Text style={styles.title}>{placeName}</Text>

          <View style={styles.infoGrid}>
            <View style={styles.infoBox}>
              <Text style={styles.infoLabel}>Jam Operasional</Text>
              <Text style={styles.infoValue}>🕒 {placeOpeningHours}</Text>
            </View>

            <View style={styles.infoBox}>
              <Text style={styles.infoLabel}>Kisaran Harga</Text>
              <Text style={styles.infoValueAccent}>💰 {placePriceRange}</Text>
            </View>
          </View>

          <View style={styles.addressBox}>
            <Text style={styles.addressLabel}>Alamat Lokasi</Text>
            <Text style={styles.addressValue}>📍 {placeAddress}</Text>
          </View>

          <View style={styles.descriptionBox}>
            <Text style={styles.descriptionLabel}>Deskripsi</Text>
            <Text style={styles.descriptionValue}>{placeDescription}</Text>
          </View>
        </View>

        {/* TOMBOL AKSI */}
        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              isVisited && styles.visitedButton,
              pressed && styles.pressed,
            ]}
            onPress={() => setIsVisited((prev) => !prev)}
          >
            <Text
              style={[
                styles.primaryButtonText,
                isVisited && styles.visitedButtonText,
              ]}
            >
              {isVisited
                ? "Batalkan Status Dikunjungi"
                : "Tandai Pernah Dikunjungi"}
            </Text>
          </Pressable>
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
    paddingBottom: 36,
    gap: KosTheme.spacing.md,
  },
  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderRadius: KosTheme.radius.sm,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
  },
  backButtonText: {
    color: KosTheme.colors.primary,
    fontSize: 15,
    fontWeight: "bold",
  },
  detailCard: {
    backgroundColor: KosTheme.colors.surface,
    borderRadius: KosTheme.radius.lg,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.lg,
    gap: 12,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  categoryBadge: {
    backgroundColor: KosTheme.colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: KosTheme.radius.pill,
  },
  categoryText: {
    color: KosTheme.colors.primary,
    fontSize: 12,
    fontWeight: "bold",
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: KosTheme.radius.pill,
  },
  statusBadgeVisited: {
    backgroundColor: KosTheme.colors.accentSoft,
  },
  statusBadgePending: {
    backgroundColor: KosTheme.colors.surfaceAlt,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  statusBadgeTextVisited: {
    color: KosTheme.colors.accent,
  },
  statusBadgeTextPending: {
    color: KosTheme.colors.textMuted,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: KosTheme.colors.text,
  },
  infoGrid: {
    gap: KosTheme.spacing.sm,
  },
  infoBox: {
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.md,
    gap: 4,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: KosTheme.colors.textMuted,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "600",
    color: KosTheme.colors.text,
  },
  infoValueAccent: {
    fontSize: 15,
    fontWeight: "bold",
    color: KosTheme.colors.accent,
  },
  addressBox: {
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.md,
    gap: 4,
  },
  addressLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: KosTheme.colors.textMuted,
  },
  addressValue: {
    fontSize: 14,
    lineHeight: 20,
    color: KosTheme.colors.text,
  },
  descriptionBox: {
    gap: 6,
    marginTop: 4,
  },
  descriptionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: KosTheme.colors.textMuted,
  },
  descriptionValue: {
    fontSize: 15,
    lineHeight: 22,
    color: KosTheme.colors.text,
  },
  actions: {
    gap: KosTheme.spacing.sm,
  },
  primaryButton: {
    backgroundColor: KosTheme.colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: KosTheme.radius.md,
    alignItems: "center",
  },
  visitedButton: {
    backgroundColor: KosTheme.colors.accent,
  },
  primaryButtonText: {
    color: KosTheme.colors.primaryText,
    fontSize: 15,
    fontWeight: "bold",
  },
  visitedButtonText: {
    color: KosTheme.colors.bg,
  },
  pressed: {
    opacity: 0.82,
  },
});
