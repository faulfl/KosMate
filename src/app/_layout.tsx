import * as Notifications from "expo-notifications";
import {
  type Href,
  Stack,
  usePathname,
  useRouter,
  useSegments,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";
import { AuthProvider, useAuth } from "../../contexts/AuthContext";
import { KosTheme } from "../constants/theme";
import {
  type AllowedNotificationRoute,
  resolveNotificationRoute,
} from "../services/notificationService";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

function AuthGuard() {
  const { session, isLoading } = useAuth();
  const segments = useSegments();
  const pathname = usePathname();
  const router = useRouter();

  const pendingRouteRef = useRef<AllowedNotificationRoute | null>(null);
  const lastHandledIdRef = useRef<string | null>(null);
  const authReadyRef = useRef(false);
  const pathnameRef = useRef(pathname);

  const inAuthGroup = segments[0] === "(auth)";

  useEffect(() => {
    if (isLoading) return;

    if (!session && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (session && inAuthGroup) {
      router.replace("/");
    }
  }, [session, isLoading, inAuthGroup, router]);

  useEffect(() => {
    if (Platform.OS === "web") return;

    const handleResponse = (
      response: Notifications.NotificationResponse | null,
    ) => {
      if (!response) return;

      const notificationId = response.notification.request.identifier;
      if (lastHandledIdRef.current === notificationId) return;
      lastHandledIdRef.current = notificationId;

      const rawData = response.notification.request.content.data as
        | Record<string, unknown>
        | undefined;
      const targetRoute = resolveNotificationRoute(rawData);

      console.log("[KosMate Notification Tap]", {
        id: notificationId,
        targetRoute,
        rawData,
      });

      Notifications.clearLastNotificationResponse();

      if (authReadyRef.current) {
        if (pathnameRef.current !== targetRoute) {
          router.push(targetRoute as Href);
        }
      } else {
        // Defer navigation until Supabase session hydration or login completes.
        pendingRouteRef.current = targetRoute;
      }
    };

    handleResponse(Notifications.getLastNotificationResponse());

    const receivedSub = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log("[KosMate Notification Received]", {
          id: notification.request.identifier,
          title: notification.request.content.title,
          data: notification.request.content.data,
        });
      },
    );

    const responseSub =
      Notifications.addNotificationResponseReceivedListener(handleResponse);

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  }, [router]);

  useEffect(() => {
    const authReady = !isLoading && !!session && !inAuthGroup;
    authReadyRef.current = authReady;
    pathnameRef.current = pathname;

    if (authReady && pendingRouteRef.current) {
      const destination = pendingRouteRef.current;
      pendingRouteRef.current = null;
      if (pathname !== destination) {
        router.push(destination as Href);
      }
    }
  }, [isLoading, session, inAuthGroup, pathname, router]);

  // Prevent flicker while the persisted session is still loading.
  if (isLoading) {
    return (
      <View style={styles.splashContainer}>
        <ActivityIndicator size="large" color={KosTheme.colors.primary} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="index" />
      <Stack.Screen name="food" />
      <Stack.Screen name="food-detail" />
      <Stack.Screen name="shopping" />
      <Stack.Screen name="shop-detail" />
      <Stack.Screen name="notes" />
      <Stack.Screen name="notifications" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <AuthGuard />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: KosTheme.colors.bg,
    justifyContent: "center",
    alignItems: "center",
  },
});
