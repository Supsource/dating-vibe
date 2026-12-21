import { View, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { memes } from "@/data";
import { c, s, T, HumourTag } from "./ui";
import { faces, artwork } from "@/data/art";
const reactions = [...faces];
const backgrounds = [
  "#ffe4c8",
  "#e6deff",
  "#cff4ee",
  "#d9eaff",
  "#ffdce7",
  "#fff1bc",
];
function Reaction({ id, prop }: { id: number; prop: string }) {
  const seed = (id * 2654435761) >>> 0;
  if (id === 20 || seed % 5 === 0)
    return (
      <Image
        source={memes[id === 20 ? 8 : (seed >>> 8) % 20].image}
        style={StyleSheet.absoluteFill}
      />
    );
  const face = reactions[(seed >>> 12) % reactions.length];
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: backgrounds[(seed >>> 6) % backgrounds.length] },
      ]}
    >
      <Image
        source={artwork[face]}
        contentFit="contain"
        style={{
          width: "76%",
          height: "83%",
          left: "4%",
          top: "6%",
          transform: [{ rotate: seed % 2 ? "-9deg" : "8deg" }],
        }}
      />
      <Image
        source={artwork[prop]}
        contentFit="contain"
        style={{
          position: "absolute",
          right: "6%",
          bottom: "17%",
          width: "36%",
          height: "41%",
          transform: [{ rotate: "13deg" }],
        }}
      />
    </View>
  );
}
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
        {m.prop ? (
          <Reaction id={id} prop={m.prop} />
        ) : (
          <Image
            source={m.image}
            accessibilityLabel={m.caption}
            style={StyleSheet.absoluteFill}
          />
        )}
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
      {m.punchline && (
        <T
          b
          size={small ? 12 : compact ? 16 : 19}
          style={{
            paddingHorizontal: small ? 10 : 22,
            paddingVertical: small ? 7 : 14,
            lineHeight: small ? 15 : compact ? 20 : 24,
          }}
        >
          {m.punchline}
        </T>
      )}
    </View>
  );
}
