import { live, mutate } from "@/store/live";
import { logout } from "@/components/Account";
import { View, Switch } from "react-native";
import { router } from "expo-router";
import { useState } from "react";
import { patch, useApp } from "@/store";
import { people } from "@/data";
import {
  s,
  c,
  T,
  UserAvatar,
  Page,
  PrimaryButton,
  Button,
  Sheet,
} from "@/components/ui";
export default function Settings() {
  const state = useApp(),
    { blocked, matches, reports, date } = state;
  const [id, set] = useState(0);
  const rows = {
    alerts: "Message notifications",
    visible: "Allow new matches",
    activity: "Show online indicators",
  };
  return (
    <Page title="Settings" backward>
      <PrimaryButton
        light
        title="Dating preferences"
        onPress={() => router.push("/profile/preferences")}
      />
      <T b size={21}>
        Notifications & privacy
      </T>
      {(Object.keys(rows) as (keyof typeof rows)[]).map((k) => (
        <View key={k} style={s.row}>
          <T style={{ flex: 1 }}>{rows[k]}</T>
          <Switch
            accessibilityLabel={rows[k]}
            value={state[k]}
            onValueChange={(v) => {
              if (live) void mutate("/settings", { [k]: v }, "PATCH");
              else patch({ [k]: v });
            }}
          />
        </View>
      ))}
      <T b size={21}>
        Block & report
      </T>
      <T color={c.grey}>
        {live
          ? "Reports go to the moderation queue."
          : "Reports are saved on this device only."}
      </T>
      {[...new Set([...matches, ...blocked, date])].filter(Boolean).map((i) => (
        <View key={i} style={s.row}>
          <UserAvatar id={i} hidden={i === date && !state.revealed} />
          <T b style={{ flex: 1 }}>
            {i === date && !state.revealed ? "Secret Toast" : people[i].name}
          </T>
          <Button style={{ paddingVertical: 14 }} onPress={() => set(i)}>
            <T size={14}>{reports[i] ? "Reported" : "Report"}</T>
          </Button>
          <Button
            style={{ paddingVertical: 14 }}
            onPress={() =>
              live
                ? void mutate("/rooms/" + i + "/safety", {
                    blocked: !blocked.includes(i),
                  })
                : patch({
                    blocked: blocked.includes(i)
                      ? blocked.filter((n) => n !== i)
                      : [...blocked, i],
                  })
            }
          >
            <T size={14} color="#ba2348">
              {blocked.includes(i) ? "Unblock" : "Block"}
            </T>
          </Button>
        </View>
      ))}
      {!!id && (
        <Sheet title="Report" close={() => set(0)}>
          {reports[id] && <T>Saved reason · {reports[id]}</T>}
          {["Spam", "Harassment", "Impersonation", "Other"].map((reason) => (
            <PrimaryButton
              light
              key={reason}
              title={reason}
              onPress={() => {
                if (live)
                  void mutate("/rooms/" + id + "/safety", { report: reason });
                else patch({ reports: { ...reports, [id]: reason } });
                set(0);
              }}
            />
          ))}
        </Sheet>
      )}
      {live && (
        <PrimaryButton
          title="Sign out"
          onPress={() => {
            router.replace("/");
            void logout();
          }}
        />
      )}
    </Page>
  );
}
