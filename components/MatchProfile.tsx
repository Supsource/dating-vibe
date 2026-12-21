import { live } from "@/store/live";
import { ModalViewport, scrollProps } from "./Viewport";
import { useState, useRef } from "react";
import { Modal, View, ScrollView, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { useReducedMotion } from "react-native-reanimated";
import I from "@expo/vector-icons/Ionicons";
import { compatibility, useApp, send } from "@/store";
import { matchProfile, ProfileReply } from "@/data/matches";
import { c, s, T, Button, Circle, PrimaryButton } from "./ui";
import { VoicePlayer } from "./ProfileMedia";
import { PromptCard } from "./ProfilePrompts";

export function ReplyPreview({
  id,
  reply,
  own = false,
}: {
  own?: boolean;
  id: number;
  reply: ProfileReply;
}) {
  const person = matchProfile(id);
  const myPhotos = useApp((s) => s.photos);
  return (
    <View
      style={[
        s.row,
        {
          backgroundColor: c.soft,
          padding: 12,
          borderRadius: 16,
          maxWidth: 360,
        },
      ]}
    >
      {reply.kind === "photo" && (
        <Image
          style={{ width: 76, height: 82, borderRadius: 12 }}
          source={own ? myPhotos[reply.index] : person.photos[reply.index]}
        />
      )}
      <View style={{ flexShrink: 1, gap: 4 }}>
        <T b color="#ac214e" size={14}>
          {own ? "Your" : person.name + "’s"} {reply.kind}
        </T>
        {reply.kind === "prompt" && (
          <>
            <T b size={14}>
              {reply.item.question}
            </T>
            <T size={14}>{reply.item.answer}</T>
          </>
        )}
      </View>
    </View>
  );
}

export function MatchProfile({
  id,
  close,
  chat,
}: {
  id: number;
  close: () => void;
  chat: () => void;
}) {
  const replyScroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const allowed = useApp(
    (state) =>
      state.matches.includes(id) &&
      !state.blocked.includes(id) &&
      (state.date !== id || state.revealed),
  );
  const [reply, select] = useState<ProfileReply>(),
    [text, set] = useState("");
  const reduce = useReducedMotion();
  useApp((s) => s.history);
  if (!allowed) return null;
  const person = matchProfile(id);
  function finish() {
    close();
    chat();
  }
  function cancel() {
    set("");
    select(undefined);
  }
  const submit = async () => {
    if (reply && text.trim()) {
      if (await send(id, text.trim(), undefined, reply)) finish();
    }
  };
  function photo(index: number) {
    if (!person.photos[index]) return null;
    return (
      <View style={{ position: "relative" }}>
        <Image
          source={person.photos[index]}
          accessibilityLabel={person.name + " photo " + (index + 1)}
          style={{
            width: "100%",
            aspectRatio: 1.07,
            borderRadius: c.radius,
            backgroundColor: c.soft,
          }}
        />
        <View style={{ position: "absolute", bottom: 14, right: 14 }}>
          <Circle
            icon="chatbubble-outline"
            label={"Reply to photo " + (index + 1)}
            size={52}
            bg="white"
            raised
            onPress={() => select({ kind: "photo", index })}
          />
        </View>
      </View>
    );
  }
  return (
    <Modal
      visible
      transparent
      animationType={reduce ? "none" : "fade"}
      onRequestClose={reply ? cancel : close}
    >
      <ModalViewport>
        <SafeAreaView style={{ flex: 1, backgroundColor: "#17141e73" }}>
          <View
            style={{
              flex: 1,
              width: "100%",
              maxWidth: 540,
              alignSelf: "center",
              backgroundColor: "white",
            }}
          >
            <View
              style={{ flex: 1 }}
              pointerEvents={reply ? "none" : "auto"}
              accessibilityElementsHidden={!!reply}
              importantForAccessibility={reply ? "no-hide-descendants" : "auto"}
            >
              <View
                style={[s.row, { paddingHorizontal: 18, paddingVertical: 12 }]}
              >
                <Circle
                  icon="chevron-back"
                  label="Close profile"
                  onPress={close}
                />
                <T b size={22} style={{ flex: 1 }}>
                  {person.name}, {person.age}
                </T>
                <Circle
                  icon="chatbubbles-outline"
                  label={"Chat with " + person.name}
                  onPress={finish}
                />
              </View>
              <ScrollView
                {...scrollProps}
                contentContainerStyle={{ padding: 18, paddingTop: 0, gap: 18 }}
              >
                {photo(0)}
                <View style={s.row}>
                  <I name="location-outline" size={18} />
                  <T style={{ flex: 1 }}>
                    {live
                      ? person.location || "Location not shared"
                      : person.location + " · " + person.distance + " km"}
                  </T>
                  <T b color="#b52250" size={14}>
                    {compatibility(id).score}% humour match
                  </T>
                </View>
                <T size={19}>{person.bio}</T>
                {(
                  [
                    ["briefcase-outline", person.job],
                    ["school-outline", person.school],
                    ["heart-outline", person.interests],
                    ["happy-outline", person.favourites.join(" · ")],
                  ] as const
                )
                  .filter(([, value]) => !!value)
                  .map(([icon, value]) => (
                    <View style={s.row} key={icon}>
                      <I name={icon} size={21} />
                      <T style={{ flex: 1 }}>{value}</T>
                    </View>
                  ))}
                {!!person.voice && <VoicePlayer uri={person.voice} />}
                {person.prompts.map((item, i) => (
                  <View key={item.question} style={{ gap: 18 }}>
                    <Button
                      label={
                        "Reply to prompt " + (i + 1) + ": " + item.question
                      }
                      style={{
                        alignItems: "stretch",
                        backgroundColor: c.soft,
                        borderRadius: c.radius,
                      }}
                      onPress={() => select({ kind: "prompt", item })}
                    >
                      <PromptCard item={item} />
                      <View
                        style={[
                          s.row,
                          { paddingLeft: 20, paddingBottom: 16, gap: 7 },
                        ]}
                      >
                        <I name="chatbubble-outline" size={18} />
                        <T b size={14}>
                          Reply
                        </T>
                      </View>
                    </Button>
                    {photo(i + 1)}
                  </View>
                ))}
                {person.photos.slice(person.prompts.length + 1).map((_, i) => (
                  <View key={i}>{photo(i + person.prompts.length + 1)}</View>
                ))}
                <PrimaryButton
                  title={"Message " + person.name}
                  onPress={finish}
                />
              </ScrollView>
            </View>
            {reply && (
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: 0,
                  right: 0,
                  backgroundColor: "#11122266",
                  justifyContent: "flex-end",
                }}
              >
                <ScrollView
                  {...scrollProps}
                  onLayout={() =>
                    replyScroll.current?.scrollToEnd({ animated: false })
                  }
                  ref={replyScroll}
                  style={{
                    flexGrow: 0,
                    backgroundColor: "white",
                    borderTopLeftRadius: 26,
                    borderTopRightRadius: 26,
                  }}
                  contentContainerStyle={{ padding: 20, gap: 16 }}
                >
                  <View style={s.row}>
                    <T b size={21} style={{ flex: 1 }}>
                      Reply to {person.name}
                    </T>
                    <Circle
                      icon="close"
                      label="Cancel reply"
                      onPress={cancel}
                    />
                  </View>
                  <ReplyPreview id={id} reply={reply} />
                  <TextInput
                    autoFocus
                    accessibilityLabel="Your reply"
                    value={text}
                    onChangeText={set}
                    placeholder="Write a reply…"
                    style={[s.field, { minHeight: 64, maxHeight: 108 }]}
                    multiline
                    maxLength={600}
                  />
                  <PrimaryButton
                    title="Send reply"
                    disabled={!text.trim()}
                    onPress={submit}
                  />
                </ScrollView>
              </View>
            )}
          </View>
        </SafeAreaView>
      </ModalViewport>
    </Modal>
  );
}
