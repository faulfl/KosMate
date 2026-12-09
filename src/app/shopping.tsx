import { KosTheme } from "@/constants/theme";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  getShoppingPlaces,
  ShoppingPlace,
} from "../services/shoppingService";

export default function ShoppingScreen() {
  const router = useRouter();

  const [places, setPlaces] = useState<ShoppingPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");

  const loadShoppingData = useCallback(async () => {
    try {
      const data = await getShoppingPlaces();
      setError("");
      setPlaces(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal mengambil data tempat belanja",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRetry = useCallback(async () => {
    setLoading(true);
    await loadShoppingData();
  }, [loadShoppingData]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadShoppingData();
    setRefreshing(false);
  }, [loadShoppingData]);

  useEffect(() => {
    let active = true;
    getShoppingPlaces()
      .then((data) => {
        if (!active) return;
        setError("");
        setPlaces(data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Gagal mengambil data tempat belanja",
        );
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(places.map((item) => item.category.trim()).filter(Boolean)),
    );
    return ["Semua", ...unique];
  }, [places]);

  const filteredPlaces = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return places.filter((item) => {
      const matchesCategory =
        selectedCategory === "Semua" ||
        item.category.trim() === selectedCategory;

      if (!matchesCategory) return false;
      if (!query) return true;

      return (
        item.name.toLowerCase().includes(query) ||
        item.address.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        (item.description ?? "").toLowerCase().includes(query)
      );
    });
  }, [places, searchQuery, selectedCategory]);

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* HEADER */}
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
          onPress={handleBack}
        >
          <Text style={styles.backButtonText}>‹ Kembali</Text>
        </Pressable>

        <Text style={styles.title}>Belanja Kebutuhan</Text>
        <Text style={styles.subtitle}>
          Swalayan, minimarket, ATK & kebutuhan anak kos sekitar kampus
        </Text>

        {/* PENCARIAN */}
        <TextInput
          style={styles.searchInput}
          placeholder="Cari swalayan, kategori, atau alamat..."
          placeholderTextColor={KosTheme.colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        {/* FILTER KATEGORI */}
        <View style={styles.chipsWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsContent}
          >
            {categories.map((category) => {
              const active = selectedCategory === category;
              return (
                <Pressable
                  key={category}
                  onPress={() => setSelectedCategory(category)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {category}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* DAFTAR TEMPAT BELANJA */}
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={KosTheme.colors.primary} />
            <Text style={styles.stateText}>
              Memuat daftar tempat belanja...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.pressed,
              ]}
              onPress={() => void handleRetry()}
            >
              <Text style={styles.retryButtonText}>Coba Lagi</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={filteredPlaces}
            keyExtractor={(item) => item.id.toString()}
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>
                  {places.length === 0
                    ? "Belum ada daftar tempat belanja."
                    : "Tidak ada tempat belanja yang cocok dengan pencarianmu."}
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/shop-detail",
                    params: {
                      id: String(item.id),
                      name: item.name,
                      category: item.category,
                      description: item.description ?? "",
                      opening_hours: item.opening_hours ?? "",
                      price_range: item.price_range ?? "",
                      address: item.address,
                    },
                  })
                }
                style={({ pressed }) => [
                  styles.card,
                  pressed && styles.cardPressed,
                ]}
              >
                <View style={styles.cardTopRow}>
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryText}>{item.category}</Text>
                  </View>
                  <Text style={styles.openingHours}>
                    {item.opening_hours || "Jam belum tersedia"}
                  </Text>
                </View>

                <Text style={styles.name}>{item.name}</Text>

                {item.price_range ? (
                  <Text style={styles.priceRange}>{item.price_range}</Text>
                ) : null}

                {item.description ? (
                  <Text style={styles.description} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}

                <View style={styles.cardFooter}>
                  <Text style={styles.address} numberOfLines={1}>
                    📍 {item.address}
                  </Text>
                  <Text style={styles.detailLink}>Lihat Detail ›</Text>
                </View>
              </Pressable>
            )}
          />
        )}
      </View>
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
    paddingHorizontal: KosTheme.spacing.lg,
    paddingTop: KosTheme.spacing.sm,
  },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: KosTheme.spacing.sm,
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
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: KosTheme.colors.primary,
  },
  subtitle: {
    fontSize: 14,
    color: KosTheme.colors.textMuted,
    marginTop: 4,
    marginBottom: KosTheme.spacing.md,
  },
  searchInput: {
    backgroundColor: KosTheme.colors.surfaceAlt,
    color: KosTheme.colors.text,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    borderRadius: KosTheme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  chipsWrapper: {
    marginTop: KosTheme.spacing.sm,
    marginBottom: KosTheme.spacing.md,
  },
  chipsContent: {
    gap: 8,
    paddingRight: 12,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: KosTheme.radius.pill,
    backgroundColor: KosTheme.colors.surface,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
  },
  chipActive: {
    backgroundColor: KosTheme.colors.primary,
    borderColor: KosTheme.colors.primary,
  },
  chipText: {
    color: KosTheme.colors.textMuted,
    fontSize: 13,
    fontWeight: "600",
  },
  chipTextActive: {
    color: KosTheme.colors.primaryText,
    fontWeight: "bold",
  },
  centerState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
  },
  stateText: {
    color: KosTheme.colors.textMuted,
    fontSize: 14,
  },
  errorText: {
    color: KosTheme.colors.danger,
    textAlign: "center",
    fontSize: 14,
  },
  retryButton: {
    backgroundColor: KosTheme.colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: KosTheme.radius.sm,
  },
  retryButtonText: {
    color: KosTheme.colors.primaryText,
    fontWeight: "bold",
    fontSize: 14,
  },
  listContent: {
    paddingBottom: 28,
    gap: 12,
  },
  emptyBox: {
    backgroundColor: KosTheme.colors.surface,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.lg,
    alignItems: "center",
  },
  emptyText: {
    color: KosTheme.colors.textMuted,
    textAlign: "center",
    fontSize: 14,
  },
  card: {
    backgroundColor: KosTheme.colors.surface,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.md,
    gap: 8,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  categoryBadge: {
    backgroundColor: KosTheme.colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: KosTheme.radius.pill,
  },
  categoryText: {
    color: KosTheme.colors.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  openingHours: {
    color: KosTheme.colors.accent,
    fontWeight: "bold",
    fontSize: 13,
  },
  name: {
    fontSize: 18,
    fontWeight: "bold",
    color: KosTheme.colors.text,
  },
  priceRange: {
    fontSize: 13,
    fontWeight: "600",
    color: KosTheme.colors.primary,
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    color: KosTheme.colors.textMuted,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: KosTheme.colors.border,
    gap: 12,
  },
  address: {
    flex: 1,
    fontSize: 12,
    color: KosTheme.colors.textMuted,
  },
  detailLink: {
    fontSize: 13,
    fontWeight: "bold",
    color: KosTheme.colors.primary,
  },
  pressed: {
    opacity: 0.8,
  },
  cardPressed: {
    opacity: 0.88,
    borderColor: KosTheme.colors.primary,
  },
});
