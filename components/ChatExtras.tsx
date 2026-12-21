import { useState } from "react";
import { View, Keyboard } from "react-native";
import { Image } from "expo-image";
import { launchImageLibraryAsync } from "expo-image-picker";
import { Message, people } from "@/data";
import { send, patch } from "@/store";
import { live, mutate } from "@/store/live";
import { prepareMedia } from "./media";
import { VoiceEditor, VoicePlayer } from "./ProfileMedia";
import { Button, Circle, PrimaryButton, Sheet, T, c, s } from "./ui";

export function Quote({
  quote,
  id,
}: {
  quote: NonNullable<Message["quote"]>;
  id: number;
}) {
  return (
    <View
      style={{
        borderLeftWidth: 3,
        borderColor: c.pink,
        padding: 9,
        borderRadius: 8,
        backgroundColor: "#fff0f4",
      }}
    >
      <T b size={13} color="#aa2047">
        {quote.mine ? "You" : people[id].name}
      </T>
      <T numberOfLines={2} size={14}>
        {quote.text}
      </T>
    </View>
  );
}
export function MediaBubble({ m }: { m: Message }) {
  const [zoom, set] = useState(false);
  if (m.kind === "voice")
    return (
      <View style={{ width: 235, maxWidth: "100%" }}>
        <VoicePlayer note uri={m.attachment!} />
      </View>
    );
  return (
    <>
      <Button label="View photo" onPress={() => set(true)}>
        <Image
          source={m.attachment}
          style={{
            width: 210,
            height: 240,
            borderRadius: 18,
            backgroundColor: c.soft,
          }}
        />
      </Button>
      {zoom && (
        <Sheet title="Photo" close={() => set(false)}>
          <Image
            source={m.attachment}
            contentFit="contain"
            style={{ width: "100%", height: 420 }}
          />
        </Sheet>
      )}
    </>
  );
}
const emoji: Record<string, string> = {
  heart: "❤️",
  laugh: "😂",
  fire: "🔥",
  wow: "😮",
  sad: "😢",
  like: "👍",
};
export function MessageActions({
  m,
  id,
  index,
  respond,
}: {
  m: Message;
  id: number;
  index: number;
  respond: (m: Message) => void;
}) {
  const [open, set] = useState(false);
  function react(key: string) {
    const type = m.myReaction === key ? undefined : key;
    if (live)
      void mutate("/rooms/" + id + "/reaction", {
        message: m.id,
        type: type ?? null,
      });
    else
      patch((state) => ({
        threads: {
          ...state.threads,
          [id]: state.threads[id].map((item, i) =>
            i === index ? { ...item, myReaction: type } : item,
          ),
        },
      }));
    set(false);
  }
  return (
    <>
      <Button
        label="React to message"
        style={{
          minHeight: 28,
          minWidth: 30,
          backgroundColor: c.soft,
          borderRadius: 16,
          paddingHorizontal: 6,
        }}
        onPress={() => {
          Keyboard.dismiss();
          set(true);
        }}
      >
        {m.myReaction || m.theirReaction ? (
          <T size={15}>
            {emoji[m.myReaction ?? ""]}
            {emoji[m.theirReaction ?? ""]}
          </T>
        ) : (
          <T b color={c.grey}>
            ＋
          </T>
        )}
      </Button>
      <Button
        label="Reply to message"
        style={{ minHeight: 28 }}
        onPress={() => respond(m)}
      >
        <T size={13} b color="#ad2047">
          Reply
        </T>
      </Button>
      {open && (
        <Sheet title="React to message" close={() => set(false)}>
          <View
            style={[
              s.row,
              { flexWrap: "wrap", justifyContent: "center", gap: 5 },
            ]}
          >
            {Object.entries(emoji).map(([key, value]) => (
              <Button
                key={key}
                label={(m.myReaction === key ? "Remove " : "React with ") + key}
                style={{
                  padding: 7,
                  borderRadius: 22,
                  backgroundColor: m.myReaction === key ? "#ffddea" : c.soft,
                }}
                onPress={() => react(key)}
              >
                <T size={25}>{value}</T>
              </Button>
            ))}
          </View>
          {!!m.myReaction && (
            <PrimaryButton
              light
              title="Remove reaction"
              onPress={() => react(m.myReaction!)}
            />
          )}
        </Sheet>
      )}
    </>
  );
}
export function Attachments({
  id,
  quote,
  clear,
  memes,
}: {
  id: number;
  quote?: Message;
  clear: () => void;
  memes: () => void;
}) {
  const [panel, open] = useState(""),
    [uri, set] = useState(""),
    [busy, lock] = useState(false),
    [error, warn] = useState("");
  function close() {
    if (!busy) {
      open("");
      set("");
      warn("");
    }
  }
  async function pick() {
    lock(true);
    warn("");
    try {
      const result = await launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (!result.canceled) {
        set(await prepareMedia(result.assets[0].uri, "photo"));
        open("Photo");
      }
    } catch {
      warn("Couldn’t open this photo. Check photo permissions and try again.");
    } finally {
      lock(false);
    }
  }
  async function submit() {
    if (busy || !uri) return;
    lock(true);
    warn("");
    try {
      const ok = await send(id, panel, undefined, undefined, quote, {
        uri,
        kind: panel === "Photo" ? "photo" : "voice",
      });
      if (ok) {
        close();
        clear();
      } else warn("Couldn’t send. Try again.");
    } catch (e) {
      warn(e instanceof Error ? e.message : "Upload failed");
    } finally {
      lock(false);
    }
  }
  function show(name: string) {
    Keyboard.dismiss();
    open(name);
  }
  return (
    <>
      <Circle
        label="Share photo or meme"
        icon="add"
        onPress={() => show("Share")}
      />
      <Circle
        label="Voice note"
        icon="mic-outline"
        onPress={() => show("Voice note")}
      />
      {!!panel && (
        <Sheet title={panel} close={close}>
          {panel === "Share" ? (
            <>
              <PrimaryButton
                disabled={busy}
                title="Choose photo"
                onPress={pick}
              />
              <PrimaryButton
                light
                disabled={busy}
                title="Liked memes"
                onPress={() => {
                  close();
                  memes();
                }}
              />
            </>
          ) : panel === "Photo" ? (
            <Image
              source={uri}
              contentFit="contain"
              style={{ width: "100%", height: 280 }}
            />
          ) : (
            <VoiceEditor note uri={uri} change={set} lock={lock} />
          )}
          {!!error && <T color="#aa2047">{error}</T>}
          {!!uri && (
            <PrimaryButton
              disabled={busy}
              title={"Send " + panel.toLowerCase()}
              onPress={submit}
            />
          )}
        </Sheet>
      )}
    </>
  );
}
