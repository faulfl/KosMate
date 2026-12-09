import { KosTheme } from "@/constants/theme";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function FoodDetailScreen() {
  const router = useRouter();

  const { name, category, description, price, address, distance } =
    useLocalSearchParams<{
      id?: string;
      name?: string;
      category?: string;
      description?: string;
      price?: string;
      address?: string;
      distance?: string;
    }>();

  const [isTried, setIsTried] = useState(false);

  const foodName = name ?? "Detail Kuliner";
  const foodCategory = category ?? "Kuliner";
  const foodDescription =
    description && description.trim().length > 0
      ? description
      : "Belum ada deskripsi untuk tempat kuliner ini.";
  const parsedPrice = Number(price);
  const formattedPrice = Number.isFinite(parsedPrice)
    ? `Rp${parsedPrice.toLocaleString("id-ID")}`
    : "Harga belum tersedia";
  const foodAddress = address ?? "Alamat belum tersedia";

  useEffect(() => {
    console.log(
      isTried
        ? `${foodName} ditandai sudah dicoba`
        : `${foodName} belum dicoba`,
    );
  }, [isTried, foodName]);

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/food");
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
          <Text style={styles.backButtonText}>Kembali</Text>
        </Pressable>

        {/* KARTU DETAIL UTAMA */}
        <View style={styles.detailCard}>
          <View style={styles.topRow}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{foodCategory}</Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                isTried ? styles.statusBadgeTried : styles.statusBadgePending,
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  isTried
                    ? styles.statusBadgeTextTried
                    : styles.statusBadgeTextPending,
                ]}
              >
                {isTried ? "Sudah Dicoba" : "Belum Dicoba"}
              </Text>
            </View>
          </View>

          <Text style={styles.title}>{foodName}</Text>
          <Text style={styles.price}>{formattedPrice}</Text>

          <View style={styles.addressBox}>
            <Text style={styles.addressLabel}>Alamat Lokasi</Text>
            <Text style={styles.addressValue}>📍 {foodAddress}</Text>
            {distance ? (
              <Text
                style={{
                  color: KosTheme.colors.accent,
                  fontWeight: "700",
                  marginTop: 4,
                  fontSize: 13,
                }}
              >
                📏 Jarak sekitar {distance} dari lokasimu
              </Text>
            ) : null}
          </View>

          <View style={styles.descriptionBox}>
            <Text style={styles.descriptionLabel}>Deskripsi</Text>
            <Text style={styles.descriptionValue}>{foodDescription}</Text>
          </View>
        </View>

        {/* TOMBOL AKSI */}
        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              isTried && styles.triedButton,
              pressed && styles.pressed,
            ]}
            onPress={() => setIsTried((prev) => !prev)}
          >
            <Text
              style={[
                styles.primaryButtonText,
                isTried && styles.triedButtonText,
              ]}
            >
              {isTried ? "Batalkan Status Dicoba" : "Tandai Sudah Dicoba"}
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
  statusBadgeTried: {
    backgroundColor: KosTheme.colors.accentSoft,
  },
  statusBadgePending: {
    backgroundColor: KosTheme.colors.surfaceAlt,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  statusBadgeTextTried: {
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
  price: {
    fontSize: 20,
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
  triedButton: {
    backgroundColor: KosTheme.colors.accent,
  },
  primaryButtonText: {
    color: KosTheme.colors.primaryText,
    fontSize: 15,
    fontWeight: "bold",
  },
  triedButtonText: {
    color: KosTheme.colors.bg,
  },
  pressed: {
    opacity: 0.82,
  },
});
