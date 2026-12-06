import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { Text, View } from "react-native";
import { orpc } from "@/lib/api";

// Temporary wiring check between mobile and API; replace with the real home screen.
export default function Home() {
  const { data, error, isPending } = useQuery(
    orpc.ping.queryOptions({ input: { name: "mobile" } }),
  );

  return (
    <View className="flex-1 items-center justify-center gap-2 bg-white p-6">
      <Stack.Screen options={{ title: "FKDM" }} />
      <Text className="text-2xl font-semibold">FKDM v2</Text>
      <Text className="text-gray-600">
        {isPending
          ? "Menghubungi API…"
          : error
            ? `API tidak terjangkau: ${error.message}`
            : `API: ${data.message}`}
      </Text>
    </View>
  );
}
