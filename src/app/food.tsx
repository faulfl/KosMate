import { KosTheme } from "@/constants/theme";
import * as Location from "expo-location";
import { Accelerometer } from "expo-sensors";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FoodPlace, getFoodPlaces } from "../services/foodService";
import { calculateDistanceKm, formatDistance } from "../utils/distance";

type FoodWithDistance = FoodPlace & {
  distanceKm: number | null;
};

export default function FoodScreen() {
  const router = useRouter();

  const [foods, setFoods] = useState<FoodPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  // State untuk fitur Location / GPS (Modul 5)
  const [location, setLocation] = useState<Location.LocationObject | null>(
    null,
  );
  const [userAddress, setUserAddress] = useState<string | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  // State & Ref untuk fitur Shake-to-Pick (expo-sensors)
  const [sensorAvailable, setSensorAvailable] = useState(false);
  const [shakeEnabled, setShakeEnabled] = useState(false);
  const [pickedFood, setPickedFood] = useState<FoodWithDistance | null>(null);
  const lastShakeRef = useRef<number>(0);

  async function handleDetectLocation() {
    setLocationLoading(true);
    setLocationError("");

    try {
      // 1. Minta izin lokasi foreground
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        setLocationError(
          "Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan perangkat untuk mengurutkan kuliner terdekat.",
        );
        return;
      }

      // 2. Ambil koordinat GPS perangkat saat ini
      const currentPosition = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation(currentPosition);

      // 3. Ubah koordinat menjadi alamat jalan (khusus Android & iOS)
      if (Platform.OS !== "web") {
        try {
          const geocoded = await Location.reverseGeocodeAsync({
            latitude: currentPosition.coords.latitude,
            longitude: currentPosition.coords.longitude,
          });

          if (geocoded.length > 0) {
            const place = geocoded[0];
            const formattedAddress = [
              place.street,
              place.district ?? place.subregion,
              place.city,
            ]
              .filter(Boolean)
              .join(", ");

            setUserAddress(formattedAddress || null);
          }
        } catch {
          // Fallback aman jika reverse geocoding gagal (mis. internet lambat)
          setUserAddress(null);
        }
      }
    } catch (err) {
      setLocationError(
        err instanceof Error
          ? err.message
          : "Gagal mendeteksi lokasi perangkat.",
      );
    } finally {
      setLocationLoading(false);
    }
  }

  const loadFoodsData = useCallback(async () => {
    try {
      const data = await getFoodPlaces();
      setError("");
      setFoods(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengambil data makanan",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRetry = useCallback(async () => {
    setLoading(true);
    await loadFoodsData();
  }, [loadFoodsData]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadFoodsData();
    setRefreshing(false);
  }, [loadFoodsData]);

  useEffect(() => {
    let active = true;
    getFoodPlaces()
      .then((data) => {
        if (!active) return;
        setError("");
        setFoods(data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Gagal mengambil data makanan",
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
      new Set(foods.map((item) => item.category.trim()).filter(Boolean)),
    );
    return ["Semua", ...unique];
  }, [foods]);

  const filteredFoods: FoodWithDistance[] = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const matched = foods.filter((item) => {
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

    // Hitung jarak ke setiap tempat jika lokasi user sudah terdeteksi
    const withDistance: FoodWithDistance[] = matched.map((item) => {
      if (location && item.latitude !== null && item.longitude !== null) {
        const distanceKm = calculateDistanceKm(
          location.coords.latitude,
          location.coords.longitude,
          item.latitude,
          item.longitude,
        );
        return { ...item, distanceKm };
      }
      return { ...item, distanceKm: null };
    });

    // Jika lokasi tersedia, urutkan dari jarak paling dekat
    if (location) {
      withDistance.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }

    return withDistance;
  }, [foods, searchQuery, selectedCategory, location]);

  // 1. Cek apakah perangkat punya sensor Accelerometer
  useEffect(() => {
    let active = true;
    Accelerometer.isAvailableAsync().then((available) => {
      if (active) {
        setSensorAvailable(available);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // 2. Aktifkan pendengar sensor Accelerometer saat mode Shake nyala
  useEffect(() => {
    if (!shakeEnabled || !sensorAvailable || filteredFoods.length === 0) {
      return;
    }

    Accelerometer.setUpdateInterval(150);

    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      const magnitude = Math.sqrt(x * x + y * y + z * z);
      const now = Date.now();

      if (magnitude > 1.75 && now - lastShakeRef.current > 1500) {
        lastShakeRef.current = now;
        const randomIndex = Math.floor(Math.random() * filteredFoods.length);
        setPickedFood(filteredFoods[randomIndex]);
      }
    });

    // Cleanup wajib: matikan sensor saat keluar halaman atau tombol Matikan ditekan
    return () => {
      subscription.remove();
    };
  }, [shakeEnabled, sensorAvailable, filteredFoods]);

  function handleRandomPick() {
    if (filteredFoods.length === 0) return;
    const randomIndex = Math.floor(Math.random() * filteredFoods.length);
    setPickedFood(filteredFoods[randomIndex]);
  }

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
          <Text style={styles.backButtonText}>Kembali</Text>
        </Pressable>

        <Text style={styles.title}>Kuliner Mahasiswa</Text>
        <Text style={styles.subtitle}>
          Rekomendasi kuliner hemat di sekitar kos
        </Text>

        {/* PANEL LOKASI GPS (expo-location) */}
        <View style={styles.deviceCard}>
          <View style={styles.deviceHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.deviceTitle}>Lokasi Kamu</Text>
              {location ? (
                <>
                  <Text style={styles.deviceSubtitle}>
                    {userAddress ??
                      `${location.coords.latitude.toFixed(4)}, ${location.coords.longitude.toFixed(4)}`}
                  </Text>
                  <Text style={styles.deviceMeta}>
                    Akurasi: ±{Math.round(location.coords.accuracy ?? 0)} m •
                    Diurutkan dari terdekat
                  </Text>
                </>
              ) : (
                <Text style={styles.deviceSubtitle}>
                  Deteksi lokasi untuk melihat jarak & kuliner terdekat
                </Text>
              )}
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.deviceButton,
                pressed && styles.pressed,
              ]}
              onPress={handleDetectLocation}
              disabled={locationLoading}
            >
              {locationLoading ? (
                <ActivityIndicator
                  size="small"
                  color={KosTheme.colors.primaryText}
                />
              ) : (
                <Text style={styles.deviceButtonText}>
                  {location ? "Perbarui" : "Deteksi"}
                </Text>
              )}
            </Pressable>
          </View>

          {locationError ? (
            <Text style={styles.deviceError}>{locationError}</Text>
          ) : null}
        </View>

        {/* PANEL SHAKE-TO-PICK (expo-sensors) */}
        <View style={styles.deviceCard}>
          <View style={styles.deviceHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.deviceTitle}>Bingung Mau Makan Apa?</Text>
              <Text style={styles.deviceSubtitle}>
                {!sensorAvailable
                  ? "Sensor tidak tersedia di perangkat ini (pakai Acak Manual)"
                  : shakeEnabled
                    ? "Mode aktif! Goyang HP kamu untuk mengacak kuliner"
                    : "Aktifkan mode goyang HP (Accelerometer) untuk acak otomatis"}
              </Text>
            </View>

            {sensorAvailable ? (
              <Pressable
                style={({ pressed }) => [
                  styles.deviceButton,
                  shakeEnabled && styles.deviceButtonActive,
                  pressed && styles.pressed,
                ]}
                onPress={() => setShakeEnabled((prev) => !prev)}
              >
                <Text style={styles.deviceButtonText}>
                  {shakeEnabled ? "Matikan" : "Aktifkan"}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                style={({ pressed }) => [
                  styles.deviceButton,
                  pressed && styles.pressed,
                ]}
                onPress={handleRandomPick}
              >
                <Text style={styles.deviceButtonText}>Acak</Text>
              </Pressable>
            )}
          </View>

          {pickedFood ? (
            <Pressable
              style={styles.pickedBox}
              onPress={() =>
                router.push({
                  pathname: "/food-detail",
                  params: {
                    id: String(pickedFood.id),
                    name: pickedFood.name,
                    category: pickedFood.category,
                    description: pickedFood.description ?? "",
                    price: String(pickedFood.price),
                    address: pickedFood.address,
                    distance: formatDistance(pickedFood.distanceKm) ?? "",
                  },
                })
              }
            >
              <Text style={styles.pickedLabel}>🎲 Rekomendasi Untukmu:</Text>
              <Text style={styles.pickedName}>{pickedFood.name}</Text>
              <Text style={styles.pickedMeta}>
                Rp{pickedFood.price.toLocaleString("id-ID")}
                {formatDistance(pickedFood.distanceKm)
                  ? ` • ${formatDistance(pickedFood.distanceKm)}`
                  : ""}
                {" • Ketuk untuk lihat detail ›"}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* PENCARIAN */}
        <TextInput
          style={styles.searchInput}
          placeholder="Cari nama makanan, kategori, atau alamat..."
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

        {/* DAFTAR KULINER */}
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={KosTheme.colors.primary} />
            <Text style={styles.stateText}>Memuat rekomendasi kuliner...</Text>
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
            data={filteredFoods}
            keyExtractor={(item) => item.id.toString()}
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>
                  {foods.length === 0
                    ? "Belum ada rekomendasi kuliner."
                    : "Tidak ada kuliner yang cocok dengan pencarianmu."}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const distanceText = formatDistance(item.distanceKm);

              return (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/food-detail",
                      params: {
                        id: String(item.id),
                        name: item.name,
                        category: item.category,
                        description: item.description ?? "",
                        price: String(item.price),
                        address: item.address,
                        distance: distanceText ?? "",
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
                    <Text style={styles.price}>
                      Rp{item.price.toLocaleString("id-ID")}
                    </Text>
                  </View>

                  <Text style={styles.name}>{item.name}</Text>

                  {distanceText ? (
                    <Text style={styles.distanceBadge}>
                      📏 {distanceText} dari kamu
                    </Text>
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
              );
            }}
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
  price: {
    color: KosTheme.colors.accent,
    fontWeight: "bold",
    fontSize: 15,
  },
  name: {
    fontSize: 18,
    fontWeight: "bold",
    color: KosTheme.colors.text,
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
  deviceCard: {
    backgroundColor: KosTheme.colors.surface,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.md,
    marginBottom: KosTheme.spacing.sm,
    gap: 8,
  },
  deviceHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  deviceTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: KosTheme.colors.text,
  },
  deviceSubtitle: {
    fontSize: 12,
    color: KosTheme.colors.textMuted,
    marginTop: 2,
  },
  deviceMeta: {
    fontSize: 11,
    color: KosTheme.colors.accent,
    marginTop: 4,
    fontWeight: "600",
  },
  deviceError: {
    fontSize: 12,
    color: KosTheme.colors.danger,
  },
  deviceButton: {
    backgroundColor: KosTheme.colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: KosTheme.radius.sm,
  },
  deviceButtonText: {
    color: KosTheme.colors.primaryText,
    fontSize: 12,
    fontWeight: "bold",
  },
  distanceBadge: {
    fontSize: 12,
    fontWeight: "700",
    color: KosTheme.colors.accent,
  },
  deviceButtonActive: {
    backgroundColor: KosTheme.colors.accent,
  },
  pickedBox: {
    backgroundColor: KosTheme.colors.primarySoft,
    borderRadius: KosTheme.radius.sm,
    borderWidth: 1,
    borderColor: KosTheme.colors.primary,
    padding: 12,
    gap: 3,
  },
  pickedLabel: {
    fontSize: 11,
    fontWeight: "bold",
    color: KosTheme.colors.primary,
  },
  pickedName: {
    fontSize: 16,
    fontWeight: "bold",
    color: KosTheme.colors.text,
  },
  pickedMeta: {
    fontSize: 12,
    color: KosTheme.colors.textMuted,
  },
});
