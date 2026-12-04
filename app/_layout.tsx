/**
 * Root layout: wraps every screen.
 *
 * Expo Router turns each file in app/ into a screen:
 *   app/index.tsx   -> "/"        (the swipe deck)
 *   app/review.tsx  -> "/review"  (trash, slides up as a sheet)
 *   app/filters.tsx -> "/filters" (what to clean, as a sheet)
 *   app/stats.tsx   -> "/stats"
 */
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SessionProvider } from '@/state/SessionProvider';
import { colors } from '@/ui/theme';

export default function RootLayout() {
  return (
    // Gestures only work inside this root view.
    <GestureHandlerRootView style={styles.root}>
      <SessionProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.text,
            headerShadowVisible: false,
            // iOS 26 headers are see-through by default and let content slide
            // under them. A solid header keeps the dark look and the layout simple.
            headerTransparent: false,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="review" options={{ title: 'Review', presentation: 'modal' }} />
          <Stack.Screen name="filters" options={{ title: 'Clean', presentation: 'modal' }} />
          <Stack.Screen name="stats" options={{ title: 'Stats' }} />
        </Stack>
      </SessionProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
