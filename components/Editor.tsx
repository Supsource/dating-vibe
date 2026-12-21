import { live, mutate, saveLiveProfile } from "@/store/live";
import { Platform } from "react-native";
import { PhotoGrid, VoiceEditor } from "./ProfileMedia";
import { prepareMedia, discardMedia } from "./media";
import { PromptEditor } from "./ProfilePrompts";
import { View, TextInput } from "react-native";
import { useState } from "react";
import { patch, useApp } from "@/store";
import { Page, T, PrimaryButton, s, back } from "./ui";
const labels: Record<string, string> = {
  name: "Name",
  age: "Age",
  bio: "Bio",
  location: "Location",
  school: "College or university",
  job: "Job title",
  workplace: "Workplace",
  interests: "Interests",
  min: "Minimum age",
  max: "Maximum age",
  distance: "Distance (km)",
};
export function Editor({ preferences = false }) {
  const { profile, preferences: p, photos, voice, answers } = useApp();
  const [pics, setPics] = useState(photos),
    [audio, setAudio] = useState(voice),
    [items, setItems] = useState(answers),
    [recording, lock] = useState(false),
    [saving, busy] = useState(false);
  const [values, set] = useState<Record<string, string>>(
      preferences ? { ...p } : { ...profile },
    ),
    [error, warn] = useState("");
  async function save() {
    const v = Object.fromEntries(
      Object.entries(values).map(([k, t]) => [k, t.trim()]),
    );
    if (preferences ? Object.values(v).some((t) => !t) : !v.name)
      return warn(
        preferences ? "Please fill in each field." : "Enter your name.",
      );
    const valid = (n: string, min = 18, max = 100) =>
      /^\d+$/.test(n) && +n >= min && +n <= max;
    if (preferences) {
      if (
        !valid(v.min) ||
        !valid(v.max) ||
        +v.min > +v.max ||
        !valid(v.distance, 1, 500)
      )
        return warn(
          "Choose an age range from 18 to 100 and a distance from 1 to 500 km.",
        );
      const preferences = { min: v.min, max: v.max, distance: v.distance };
      if (live) {
        if (!(await mutate("/settings", { preferences }, "PATCH"))) return;
      } else patch({ preferences });
    } else {
      if (!valid(v.age)) return warn("Enter an age from 18 to 100.");
      if (items.some((t) => !t.answer.trim()))
        return warn("Answer or remove empty prompts.");
      busy(true);
      try {
        if (live) {
          if (
            await saveLiveProfile({
              ...profile,
              ...v,
              photos: pics,
              voice: audio,
              answers: items,
            })
          )
            back();
          busy(false);
          return;
        }
        const next =
          Platform.OS === "web"
            ? pics
            : await Promise.all(pics.map((uri) => prepareMedia(uri, "photo")));
        const intro =
          Platform.OS === "web" ? audio : await prepareMedia(audio, "voice");
        await patch({
          profile: { ...profile, ...v },
          photos: next,
          voice: intro,
          answers: items.map((t) => ({ ...t, answer: t.answer.trim() })),
        });
        for (const uri of [...photos, voice])
          if (!next.includes(uri) && intro !== uri) discardMedia(uri);
      } catch {
        busy(false);
        return warn("Couldn’t save media. Check free space and try again.");
      }
    }
    back();
  }
  return (
    <Page title={preferences ? "Dating preferences" : "Edit profile"} backward>
      {!preferences && (
        <>
          <PhotoGrid photos={pics} change={setPics} />
          <T b size={20}>
            About me
          </T>
        </>
      )}
      {Object.entries(values).map(([key, value]) => {
        const numeric = ["min", "max", "distance", "age"].includes(key);
        return (
          <View key={key} style={{ gap: 6 }}>
            <T b>{labels[key]}</T>
            <TextInput
              accessibilityLabel={labels[key]}
              style={s.field}
              placeholder={numeric || key === "name" ? "" : "Optional"}
              value={value}
              keyboardType={numeric ? "number-pad" : "default"}
              maxLength={numeric ? 3 : key === "bio" ? 200 : 55}
              multiline={key === "bio"}
              onChangeText={(t) => set({ ...values, [key]: t })}
            />
          </View>
        );
      })}
      {!preferences && (
        <>
          <VoiceEditor uri={audio} change={setAudio} lock={lock} />
          <PromptEditor items={items} change={setItems} />
        </>
      )}
      {!!error && <T color="#bd2146">{error}</T>}
      <PrimaryButton
        disabled={recording || saving}
        title="Save changes"
        onPress={save}
      />
    </Page>
  );
}
