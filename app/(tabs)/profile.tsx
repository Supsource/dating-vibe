import { View } from "react-native";
import { router } from "expo-router";
import { useApp, liked } from "@/store";
import { memes } from "@/data";
import {
  s,
  c,
  T,
  UserAvatar,
  Page,
  PrimaryButton,
  Circle,
  EmptyState,
} from "@/components/ui";
function ProfileCard({ type }: { type: string }) {
  const p = useApp((s) => s.profile);
  return (
    <View style={[s.center, { gap: 9 }]}>
      <UserAvatar id={0} size={108} />
      <T b size={26}>
        {p.name}, {p.age}
      </T>
      <T color={c.grey}>{p.location}</T>
      <T center>{p.bio}</T>
      <T center color={c.grey}>
        {p.interests}
      </T>
      <T b size={18} color="#c82750">
        {type}
      </T>
    </View>
  );
}
export default function Profile() {
  const { history, matches, blocked } = useApp(),
    ids = liked(),
    counts: Record<string, number> = {};
  ids.forEach((i) =>
    memes[i].tags.forEach((t) => (counts[t] = (counts[t] || 0) + 1)),
  );
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return (
    <Page
      title="Profile"
      right={
        <Circle
          icon="settings-outline"
          label="Settings"
          onPress={() => router.push("/profile/settings")}
        />
      }
    >
      <ProfileCard
        type={sorted.length ? sorted[0][0] + " enthusiast" : "Humour explorer"}
      />
      <PrimaryButton
        title="Edit profile"
        onPress={() => router.push("/profile/edit")}
      />
      <View style={[s.tile, s.row, { justifyContent: "space-around" }]}>
        {["Liked", "Viewed", "Matches"].map((t, i) => (
          <View key={t} style={s.center}>
            <T b size={28}>
              {
                [
                  ids.length,
                  history.length,
                  matches.filter((n) => !blocked.includes(n)).length,
                ][i]
              }
            </T>
            <T color={c.grey}>{t}</T>
          </View>
        ))}
      </View>
      <PrimaryButton
        light
        title="Liked memes"
        onPress={() => router.push("/profile/liked-memes")}
      />
      <T b size={21}>
        Favourite categories
      </T>
      {sorted.length ? (
        sorted.map(([t, n], i) => (
          <View style={{ gap: 7 }} key={t}>
            <View style={s.row}>
              <T style={{ flex: 1 }}>{t}</T>
              <T color={c.grey}>{Math.round((n * 50) / ids.length)}%</T>
            </View>
            <View
              style={{ height: 8, borderRadius: 8, backgroundColor: c.soft }}
            >
              <View
                style={{
                  height: 8,
                  borderRadius: 8,
                  width: ((n * 50) / ids.length + "%") as `${number}%`,
                  backgroundColor: i % 2 ? c.blue : c.pink,
                }}
              />
            </View>
          </View>
        ))
      ) : (
        <EmptyState text="Like a meme to discover your humour mix." />
      )}
    </Page>
  );
}
