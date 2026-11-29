import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SetupNeeded } from '../components/SetupNeeded';
import { Loading } from '../components/ui';
import { APP, isDatabaseConfigured } from '../config';
import { AuthProvider, useAuth } from '../lib/auth';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      {isDatabaseConfigured ? (
        <AuthProvider>
          <Screens />
        </AuthProvider>
      ) : (
        <SetupNeeded />
      )}
    </SafeAreaProvider>
  );
}

function Screens() {
  const { ready, session } = useAuth();
  if (!ready) return <Loading />;
  const loggedIn = !!session;
  return (
    <Stack screenOptions={{ headerShown: false, title: APP.name }}>
      {/* Pages for people who are not logged in */}
      <Stack.Protected guard={!loggedIn}>
        <Stack.Screen name="login" options={{ title: `Log in · ${APP.name}` }} />
        <Stack.Screen name="signup" options={{ title: `Create account · ${APP.name}` }} />
        <Stack.Screen name="forgot" options={{ title: `Forgot password · ${APP.name}` }} />
        <Stack.Screen name="reset" options={{ title: `New password · ${APP.name}` }} />
      </Stack.Protected>
      {/* Pages for logged-in customers */}
      <Stack.Protected guard={loggedIn}>
        <Stack.Screen name="index" options={{ title: `My cars · ${APP.name}` }} />
        <Stack.Screen name="cars/add" options={{ title: `Add a car · ${APP.name}` }} />
        <Stack.Screen name="cars/[id]/index" />
        <Stack.Screen name="cars/[id]/edit" options={{ title: `Edit car · ${APP.name}` }} />
        <Stack.Screen name="soon" />
        <Stack.Screen name="other" options={{ title: `Pay for someone else · ${APP.name}` }} />
        <Stack.Screen name="account" options={{ title: `My account · ${APP.name}` }} />
      </Stack.Protected>
    </Stack>
  );
}
