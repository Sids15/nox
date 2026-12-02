import { useAuth } from "@nox/features";
import { Redirect } from "expo-router";
import { Platform } from "react-native";
import { Landing } from "../components/landing/landing";

/**
 * Entry route. Signed in: straight to Tasks. Signed out on the web: the public home page (what Nox
 * is, the privacy promise, the way in), so nox-app.in explains itself before asking anyone to sign
 * in. Signed out in the phone app: the sign-in screen, as before.
 */
export default function Index() {
  const { isAuthenticated, recovery, status } = useAuth();
  if (recovery) return <Redirect href="/(auth)/reset-password" />;
  if (isAuthenticated) return <Redirect href="/(tabs)/tasks" />;
  if (Platform.OS === "web") return status === "unauthenticated" ? <Landing /> : null;
  return <Redirect href="/(auth)/login" />;
}
