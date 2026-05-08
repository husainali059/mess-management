import { Stack, router } from "expo-router";
import { useEffect } from "react";
import { getToken } from "../services/storage";

export default function Root() {
  useEffect(() => {
    getToken().then((token) => {
      if (!token) {
        router.replace("/(auth)/login");
      }
    });
  }, []);

  return <Stack screenOptions={{ headerShown: false }} />;
}