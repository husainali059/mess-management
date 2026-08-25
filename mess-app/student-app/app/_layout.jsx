import { Stack, router } from "expo-router";
import { useEffect } from "react";
import { getToken } from "../services/storage";

export default function Root() {
  useEffect(() => {
    getToken()
      .then((token) => {
        if (!token) {
          router.replace("/(auth)/login");
        }
      })
      .catch((err) => {
        console.error("Failed to read the stored session token:", err);
        router.replace("/(auth)/login");
      });
  }, []);

  return <Stack screenOptions={{ headerShown: false }} />;
}