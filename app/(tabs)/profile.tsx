import { Image } from "expo-image";
import { useState } from "react";
import { ScrollView } from "react-native";
import I from "@expo/vector-icons/Ionicons";
import { photoSource, VoicePlayer } from "@/components/ProfileMedia";
import { PromptCard } from "@/components/ProfilePrompts";
import { View } from "react-native";
import { router } from "expo-router";
import { useApp, liked } from "@/store";
import { memes } from "@/data";
import {
  s,
  c,
  T,
  Button,
  Sheet,
  Page,
  PrimaryButton,
  Circle,
  EmptyState,
} from "@/components/ui";
function ProfileCard({ type }: { type: string }) {
  const { profile: p, photos, voice, answers } = useApp();
  const [index, set] = useState(0);
  const [preview, show] = useState(false);
  const selected = Math.min(index, photos.length - 1);
  return (
    <>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <View style={{ flex: 1 }}>
          <T b size={28}>
            {p.name}, {p.age}
          </T>
          {!!p.location && <T color={c.grey}>{p.location}</T>}
        </View>
        <Button
          style={{
            paddingHorizontal: 18,
            paddingVertical: 12,
            borderRadius: 28,
            backgroundColor: c.ink,
          }}
          onPress={() => router.push("/profile/edit")}
        >
          <T b size={14} color="white">
            Edit profile
          </T>
        </Button>
      </View>
      {photos.length === 0 ? (
        <PrimaryButton
          light
          title="Add photos"
          onPress={() => router.push("/profile/edit")}
        />
      ) : (
        <Button
          label="View full photo"
          onPress={() => show(true)}
          style={{
            width: "100%",
            aspectRatio: 1.1,
            borderRadius: 24,
            overflow: "hidden",
          }}
        >
          <Image
            source={photoSource(photos[selected])}
            style={{ width: "100%", height: "100%" }}
          />
          <View
            style={{
              position: "absolute",
              bottom: 15,
              left: 16,
              paddingHorizontal: 13,
              paddingVertical: 7,
              backgroundColor: "#fffffff0",
              borderRadius: 24,
            }}
          >
            <T b size={14}>
              {type}
            </T>
          </View>
        </Button>
      )}
      {preview && (
        <Sheet
          title={"Photo " + (selected + 1) + " of " + photos.length}
          close={() => show(false)}
        >
          <Image
            source={photoSource(photos[selected])}
            style={{ width: "100%", aspectRatio: 0.85 }}
            contentFit="contain"
          />
          {photos.length > 1 && (
            <PrimaryButton
              title="Next photo"
              onPress={() => set((selected + 1) % photos.length)}
            />
          )}
        </Sheet>
      )}
      {photos.length > 1 && (
        <ScrollView horizontal contentContainerStyle={{ gap: 9 }}>
          {photos.map((uri, i) => (
            <Button
              key={i}
              label={"View photo " + (i + 1)}
              onPress={() => set(i)}
              style={{
                padding: 2,
                borderRadius: 16,
                borderWidth: 2,
                borderColor: selected === i ? c.pink : "transparent",
              }}
            >
              <Image
                source={photoSource(uri)}
                style={{ width: 58, height: 64, borderRadius: 12 }}
              />
            </Button>
          ))}
        </ScrollView>
      )}
      {!!p.bio && <T size={19}>{p.bio}</T>}
      {(
        [
          [
            "briefcase-outline",
            [p.job, p.workplace].filter(Boolean).join(" at "),
          ],
          ["school-outline", p.school],
          ["heart-outline", p.interests],
        ] as const
      ).map(([icon, text]) =>
        text ? (
          <View key={icon} style={s.row}>
            <I name={icon} size={21} />
            <T style={{ flex: 1 }}>{text}</T>
          </View>
        ) : null,
      )}
      {voice ? (
        <VoicePlayer key={voice} uri={voice} />
      ) : (
        <Button
          style={[s.row, s.tile]}
          onPress={() => router.push("/profile/edit")}
        >
          <I name="mic-outline" size={22} color={c.pink} />
          <T b>Add a voice intro</T>
        </Button>
      )}
      {answers.map((item) => (
        <PromptCard key={item.question} item={item} />
      ))}
      <T b size={22}>
        Humour stats
      </T>
    </>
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
