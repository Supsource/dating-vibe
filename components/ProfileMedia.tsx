import { useState, useEffect, useRef } from "react";
import { View, Platform } from "react-native";
import { Image } from "expo-image";
import * as Picker from "expo-image-picker";
import {
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  RecordingPresets,
  setAudioModeAsync,
  requestRecordingPermissionsAsync,
} from "expo-audio";
import { Button, Circle, T, c, s, Sheet, PrimaryButton } from "./ui";
import { people } from "@/data";
import { prepareMedia } from "./media";
import { useIsFocused } from "expo-router";
export function photoSource(uri: string) {
  return uri === "default" ? people[0].photo : uri;
}
export function PhotoGrid({
  photos,
  change,
}: {
  photos: string[];
  change: (p: string[]) => void;
}) {
  const [active, set] = useState(-1),
    [error, warn] = useState(""),
    [busy, working] = useState(false);
  async function pick(index: number) {
    set(-1);
    warn("");
    working(true);
    try {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
      });
      if (result.canceled) return;
      const uri = result.assets[0].uri;
      const next = photos.slice();
      next[index] =
        Platform.OS === "web" ? await prepareMedia(uri, "photo") : uri;
      change(next);
    } catch {
      warn(
        "Couldn’t load that photo. Try a smaller image or check photo access.",
      );
    } finally {
      working(false);
    }
  }
  return (
    <>
      <T b size={20}>
        Photos · {photos.length}/8
      </T>
      <T color={c.grey} size={14}>
        Your first photo is your cover. Tap a photo to change it.
      </T>
      <View style={[s.row, { flexWrap: "wrap", gap: 8 }]}>
        {Array.from({ length: 8 }, (_, i) => (
          <Button
            key={i}
            disabled={busy}
            label={
              photos[i] ? "Manage photo " + (i + 1) : "Add photo " + (i + 1)
            }
            style={{
              width: "22.7%",
              aspectRatio: 0.8,
              backgroundColor: c.soft,
              borderRadius: 14,
              overflow: "hidden",
            }}
            onPress={() => (photos[i] ? set(i) : pick(photos.length))}
          >
            {photos[i] ? (
              <Image
                source={photoSource(photos[i])}
                style={{ width: "100%", height: "100%" }}
              />
            ) : (
              <T size={28} color={c.grey}>
                +
              </T>
            )}
          </Button>
        ))}
      </View>
      {!!error && <T color="#bb2147">{error}</T>}
      {active >= 0 && (
        <Sheet title={"Photo " + (active + 1)} close={() => set(-1)}>
          {active > 0 && (
            <PrimaryButton
              title="Make cover"
              onPress={() => {
                change([
                  photos[active],
                  ...photos.filter((_, i) => i !== active),
                ]);
                set(-1);
              }}
            />
          )}
          <PrimaryButton
            light
            title="Replace photo"
            onPress={() => pick(active)}
          />
          {photos.length > 1 && (
            <PrimaryButton
              light
              title="Remove photo"
              onPress={() => {
                change(photos.filter((_, i) => i !== active));
                set(-1);
              }}
            />
          )}
        </Sheet>
      )}
    </>
  );
}
export function VoicePlayer({
  uri,
  note = false,
}: {
  uri: string | number;
  note?: boolean;
}) {
  const player = useAudioPlayer(uri),
    status = useAudioPlayerStatus(player),
    focused = useIsFocused();
  useEffect(() => {
    if (!focused) player.pause();
  }, [focused, player]);
  const progress = status.duration ? status.currentTime / status.duration : 0;
  return (
    <View
      style={[
        s.row,
        { padding: 12, backgroundColor: "#fff0f4", borderRadius: 24 },
      ]}
    >
      <Circle
        label={
          (status.playing ? "Pause " : "Play ") +
          (note ? "voice note" : "intro")
        }
        icon={status.playing ? "pause" : "play"}
        bg={c.pink}
        color="white"
        onPress={async () => {
          if (status.playing) return player.pause();
          await setAudioModeAsync({ playsInSilentMode: true });
          if (progress >= 0.99 || status.didJustFinish) await player.seekTo(0);
          player.play();
        }}
      />
      <View style={{ flex: 1, gap: 5 }}>
        <T b>{note ? "Voice note" : "Voice intro"}</T>
        <View
          style={{ height: 4, backgroundColor: "#edced7", borderRadius: 4 }}
        >
          <View
            style={{
              backgroundColor: c.pink,
              height: 4,
              width: (Math.min(progress, 1) * 100 + "%") as `${number}%`,
            }}
          />
        </View>
      </View>
      <T size={14}>{Math.round(status.currentTime || 0)}s</T>
    </View>
  );
}
export function VoiceEditor({
  uri,
  change,
  lock,
  note = false,
}: {
  note?: boolean;
  uri: string;
  change: (v: string) => void;
  lock: (v: boolean) => void;
}) {
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    web: { bitsPerSecond: 64000 },
  });
  const [seconds, set] = useState(-1),
    [error, warn] = useState(""),
    [busy, working] = useState(false);
  const focused = useIsFocused(),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      void setAudioModeAsync({ allowsRecording: false });
    };
  }, []);
  useEffect(() => {
    if (seconds < 0) return;
    if (seconds >= 30 || !focused) {
      void stop();
      return;
    }
    const timer = setTimeout(() => set(seconds + 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds, focused]);
  async function start() {
    lock(true);
    working(true);
    warn("");
    try {
      if (!(await requestRecordingPermissionsAsync()).granted) throw Error();
      if (!alive.current) return;
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      set(0);
    } catch {
      warn(
        "Allow microphone access to record. On web, use HTTPS or localhost.",
      );
      lock(false);
      void setAudioModeAsync({ allowsRecording: false });
    } finally {
      working(false);
    }
  }
  async function stop() {
    set(-1);
    working(true);
    try {
      await recorder.stop();
      if (!recorder.uri) throw Error();
      change(
        Platform.OS === "web"
          ? await prepareMedia(recorder.uri, "voice")
          : recorder.uri,
      );
    } catch {
      warn("Recording failed. Please try again.");
    } finally {
      void setAudioModeAsync({ allowsRecording: false });
      lock(false);
      working(false);
    }
  }
  return (
    <>
      {!note && (
        <T b size={20}>
          Voice intro
        </T>
      )}
      <T size={14} color={c.grey}>
        {note
          ? "Record up to 30 seconds. Preview before sending."
          : "Tell the story behind your favourite inside joke. Up to 30 seconds."}
      </T>
      {seconds < 0 && !!uri && !busy && (
        <VoicePlayer note={note} key={uri} uri={uri} />
      )}
      <PrimaryButton
        light={seconds < 0}
        disabled={busy}
        title={
          busy
            ? "Please wait…"
            : seconds >= 0
              ? "Stop recording · " + seconds + "s"
              : uri
                ? "Record again"
                : note
                  ? "Record voice note"
                  : "Record voice intro"
        }
        onPress={seconds >= 0 ? stop : start}
      />
      {seconds < 0 && !!uri && !busy && (
        <Button onPress={() => change("")}>
          <T color="#bb2147">{note ? "Discard" : "Remove intro"}</T>
        </Button>
      )}
      {!!error && <T color="#bb2147">{error}</T>}
    </>
  );
}
