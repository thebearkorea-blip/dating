import { ActivityIndicator, useColorScheme, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/auth/AuthProvider";
import { Tour } from "@/dev/tour";
import { compareVersions, env } from "@/env";
import { usePushNavigation } from "@/push/usePush";
import { AppProvider, useApp } from "@/state/AppProvider";
import { s } from "@/strings";
import { useColors } from "@/theme/useTheme";
import { Button } from "@/ui/Button";
import { AppText } from "@/ui/AppText";

function Gate() {
  const c = useColors();
  const { isSignedIn, isLoaded } = useAuth();
  const { me, underage, needsOnboarding, loadFailed, refreshMe } = useApp();

  const updateRequired = !!me && compareVersions(env.appVersion, me.minAppVersion) < 0;
  const ready = isSignedIn && !underage && me !== null;

  usePushNavigation(ready && !updateRequired && !needsOnboarding);

  if (!isLoaded || (isSignedIn && !underage && me === null)) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
        {loadFailed ? (
          <>
            <AppText tone="inkSub">{s.common.error}</AppText>
            <Button label={s.common.retry} kind="secondary" onPress={() => void refreshMe()} />
          </>
        ) : (
          <ActivityIndicator accessibilityLabel={s.common.loading} color={c.inkSub} />
        )}
      </View>
    );
  }

  return (
    <>
    {env.mockTour ? <Tour /> : null}
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected guard={isSignedIn && underage}>
        <Stack.Screen name="blocked" />
      </Stack.Protected>
      <Stack.Protected guard={ready && updateRequired}>
        <Stack.Screen name="update-required" />
      </Stack.Protected>
      <Stack.Protected guard={ready && !updateRequired && needsOnboarding}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={ready && !updateRequired && !needsOnboarding}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="room" />
        <Stack.Screen name="photo" options={{ presentation: "fullScreenModal", animation: "fade" }} />
        <Stack.Screen name="delete-account" options={{ presentation: "modal" }} />
      </Stack.Protected>
    </Stack>
    </>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <AuthProvider>
        <AppProvider>
          <Gate />
        </AppProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
