import { View, TextInput } from "react-native";
import { useState } from "react";
import { patch, useApp } from "@/store";
import { Page, T, PrimaryButton, s, back } from "./ui";
const labels: Record<string, string> = {
  name: "Name",
  age: "Age",
  bio: "Bio",
  location: "Location",
  interests: "Interests",
  min: "Minimum age",
  max: "Maximum age",
  distance: "Distance (km)",
};
export function Editor({ preferences = false }) {
  const { profile, preferences: p } = useApp();
  const [values, set] = useState<Record<string, string>>(
      preferences ? { ...p } : { ...profile },
    ),
    [error, warn] = useState("");
  function save() {
    const v = Object.fromEntries(
      Object.entries(values).map(([k, t]) => [k, t.trim()]),
    );
    if (Object.values(v).some((t) => !t))
      return warn("Please fill in each field.");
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
      patch({ preferences: { min: v.min, max: v.max, distance: v.distance } });
    } else {
      if (!valid(v.age)) return warn("Enter an age from 18 to 100.");
      patch({ profile: { ...profile, ...v } });
    }
    back();
  }
  return (
    <Page title={preferences ? "Dating preferences" : "Edit profile"} backward>
      {Object.entries(values).map(([key, value]) => {
        const numeric = ["min", "max", "distance", "age"].includes(key);
        return (
          <View key={key} style={{ gap: 6 }}>
            <T b>{labels[key]}</T>
            <TextInput
              accessibilityLabel={labels[key]}
              style={s.field}
              value={value}
              keyboardType={numeric ? "number-pad" : "default"}
              maxLength={numeric ? 3 : key === "bio" ? 200 : 55}
              multiline={key === "bio"}
              onChangeText={(t) => set({ ...values, [key]: t })}
            />
          </View>
        );
      })}
      {!!error && <T color="#bd2146">{error}</T>}
      <PrimaryButton title="Save changes" onPress={save} />
    </Page>
  );
}
