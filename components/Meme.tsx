import { View, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { memes } from "@/data";
import { c, s, T, HumourTag } from "./ui";
export function MemeCard({
  id,
  small = false,
  compact = false,
}: {
  id: number;
  small?: boolean;
  compact?: boolean;
}) {
  const m = memes[id];
  return (
    <View
      pointerEvents="none"
      style={{
        flex: 1,
        backgroundColor: "white",
        borderRadius: small ? 14 : c.radius,
        overflow: "hidden",
      }}
    >
      <T
        b
        size={small ? 13 : compact ? 19 : 24}
        style={{
          paddingHorizontal: small ? 10 : 24,
          paddingVertical: small ? 8 : 21,
          lineHeight: small ? 17 : compact ? 24 : 30,
        }}
      >
        {m.caption}
      </T>
      <View style={{ flex: 1 }}>
        <Image
          source={m.image}
          accessibilityLabel={m.caption}
          style={StyleSheet.absoluteFill}
        />
        {!small && (
          <View
            style={[
              s.row,
              { position: "absolute", bottom: 18, left: 18, gap: 8 },
            ]}
          >
            {m.tags.map((tag) => (
              <HumourTag key={tag} tag={tag} />
            ))}
          </View>
        )}
      </View>
    </View>
  );
}
