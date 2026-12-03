import "../src/global.css";

import { Stack, useRouter, useSegments } from "expo-router";
import * as ExpoSplashScreen from "expo-splash-screen";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, LogBox, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import SplashScreen from "./../src/screens/SplashScreen";

import { AuthProvider, ToastProvider } from "../src/context";
import { useAuth } from "../src/context/AuthContext";
import { getHasSeenOnboarding } from "../src/utils/storage";

// Suppress Expo dev-tooling infrastructure warnings that are irrelevant at runtime.
// "Cannot connect to Expo CLI" fires when the physical device's Metro inspector
// cannot reach the dev machine — it does not affect app functionality.
LogBox.ignoreLogs([
  "Cannot connect to Expo CLI",
  "Remote debugger",
]);

ExpoSplashScreen.preventAutoHideAsync();


/**
 * Inner navigator that has access to AuthContext.
 * Routes based on whether the user has a valid access token.
 */
function RootNavigator() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const [hasSeenOnboarding, setHasSeenOnboardingState] = useState<boolean | null>(null);
  const router = useRouter();
  const segments = useSegments();
  const didRedirectGuestStart = useRef(false);

  useEffect(() => {
    let mounted = true;
    getHasSeenOnboarding()
      .then((seen) => {
        if (mounted) {
          setHasSeenOnboardingState(seen);
        }
      })
      .catch(() => {
        if (mounted) {
          setHasSeenOnboardingState(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (isLoading || hasSeenOnboarding === null) return;

    if (isAuthenticated) {
      didRedirectGuestStart.current = false;
      return;
    }

    const firstSegment = segments[0] as string | undefined;
    if (!didRedirectGuestStart.current && (!firstSegment || firstSegment === "(tabs)")) {
      didRedirectGuestStart.current = true;
      router.replace(hasSeenOnboarding ? "/welcome" : "/onboarding");
    }
  }, [isLoading, hasSeenOnboarding, isAuthenticated, segments, router]);

  // While AuthContext is restoring the token from SecureStore or checking onboarding status, show a loader
  if (isLoading || hasSeenOnboarding === null) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#f0efea" }}>
        <ActivityIndicator size="large" color="#0649aa" />
      </View>
    );
  }

  const isEmployee = user?.userType === "EMPLOYEE";
  const isAdmin = isAuthenticated && isEmployee && user.role?.name.trim().toUpperCase() === "ADMIN";
  const isStaff = isAuthenticated && isEmployee && !isAdmin;
  const isCitizen = isAuthenticated && !isEmployee;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={isAdmin}>
        <Stack.Screen name="(admin)" />
      </Stack.Protected>

      <Stack.Protected guard={isStaff}>
        <Stack.Screen name="(employee)" />
      </Stack.Protected>

      <Stack.Protected guard={isCitizen}>
        <Stack.Screen name="(citizen)" />
      </Stack.Protected>

      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name={hasSeenOnboarding ? "welcome" : "onboarding"} />
        <Stack.Screen name={hasSeenOnboarding ? "onboarding" : "welcome"} />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="registration-success" />
        <Stack.Screen name="(tabs)" />
        {/* Activation screens — accessible without authentication via deep link */}
        <Stack.Screen name="activate-account" />
        <Stack.Screen name="activation-success" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    // Expo's native splash uses the same background, then this branded view takes over.
    ExpoSplashScreen.hide();

    const splashTimer = setTimeout(() => {
      setShowSplash(false);
    }, 2500);

    return () => clearTimeout(splashTimer);
  }, []);

  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AuthProvider>
          {showSplash ? <SplashScreen /> : <RootNavigator />}
        </AuthProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
