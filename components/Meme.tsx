import { ActivityIndicator, View, StyleSheet } from "react-native";
import { useState } from "react";
import { Image } from "expo-image";
import { memes } from "@/data";
import { c, s, T } from "./ui";

export function MemeCard({
  id,
  small = false,
  priority = "normal",
}: {
  id: number;
  small?: boolean;
  priority?: "low" | "normal" | "high";
  compact?: boolean;
}) {
  const card = memes[id];
  const [displayed, display] = useState<number>();
  const [failed, fail] = useState("");
  return (
    <View
      pointerEvents="none"
      style={[
        s.center,
        {
          flex: 1,
          backgroundColor: "white",
          borderRadius: small ? 14 : c.radius,
          overflow: "hidden",
        },
      ]}
    >
      {!card || failed === card.image ? (
        <T color={c.grey}>Meme unavailable</T>
      ) : (
        <>
          {displayed !== id && <ActivityIndicator color={c.pink} />}
          <Image
            source={{ uri: card.image, cacheKey: "giggle-upload-" + id }}
            priority={priority}
            cachePolicy="memory-disk"
            onLoad={() => display(id)}
            recyclingKey={String(id)}
            contentFit="contain"
            accessibilityLabel={card.caption}
            style={StyleSheet.absoluteFill}
            onError={() => fail(card.image)}
          />
        </>
      )}
    </View>
  );
}
