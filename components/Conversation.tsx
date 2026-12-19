import {
  View,
  ScrollView,
  TextInput,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { useState, useEffect, useRef, ReactNode } from "react";
import Animated, {
  FadeInDown,
  useReducedMotion,
} from "react-native-reanimated";
import {
  Button,
  c,
  Circle,
  EmptyState,
  s,
  Sheet,
  T,
  UserAvatar,
  back,
} from "./ui";
import { useApp, patch, send, liked, useTyping } from "@/store";
import { useIsFocused } from "expo-router";
import { Message, people, prompts } from "@/data";
import { MemeCard } from "./Meme";
export function MemePicker({ select }: { select: (id: number) => void }) {
  const ids = liked();
  return ids.length ? (
    <View style={[s.row, { flexWrap: "wrap" }]}>
      {ids.map((id) => (
        <Button
          key={id}
          label={"Select meme " + (id + 1)}
          style={{ width: "47%", height: 190 }}
          onPress={() => select(id)}
        >
          <View
            style={{
              width: "100%",
              flex: 1,
              borderRadius: 14,
              overflow: "hidden",
              borderColor: c.line,
              borderWidth: 1,
            }}
          >
            <MemeCard id={id} small />
          </View>
        </Button>
      ))}
    </View>
  ) : (
    <EmptyState text="Like memes in your feed to see them here." />
  );
}
function ChatBubble({ m }: { m: Message }) {
  const reduce = useReducedMotion();
  return (
    <Animated.View
      entering={reduce ? undefined : FadeInDown.duration(190)}
      style={{
        alignSelf: m.mine ? "flex-end" : "flex-start",
        maxWidth: "84%",
        gap: 5,
      }}
    >
      {m.meme !== undefined ? (
        <View
          style={{
            width: 214,
            height: 242,
            borderWidth: 1,
            borderColor: c.line,
            borderRadius: 15,
          }}
        >
          <MemeCard id={m.meme} small />
        </View>
      ) : (
        <View
          style={{
            backgroundColor: m.mine ? c.ink : c.soft,
            padding: 14,
            borderRadius: 20,
          }}
        >
          <T color={m.mine ? "white" : c.ink}>{m.text}</T>
        </View>
      )}
      <T
        color={c.grey}
        size={12}
        style={{ alignSelf: m.mine ? "flex-end" : "flex-start" }}
      >
        {m.time}
      </T>
    </Animated.View>
  );
}
function MessageInput({ id }: { id: number }) {
  const [draft, set] = useState(""),
    [panel, open] = useState("");
  function submit() {
    if (draft.trim()) {
      send(id, draft.trim());
      set("");
    }
  }
  return (
    <>
      <View style={[s.row, { gap: 6, paddingVertical: 10 }]}>
        <Circle
          icon="images-outline"
          label="Share meme"
          onPress={() => open("Liked memes")}
        />
        <Circle
          icon="happy-outline"
          label="Emoji"
          onPress={() => open("Emoji")}
        />
        <TextInput
          accessibilityLabel="Message"
          style={[s.field, { flex: 1, minWidth: 0 }]}
          placeholder="Message…"
          value={draft}
          onChangeText={set}
          returnKeyType="send"
          onSubmitEditing={submit}
        />
        <Circle
          icon="arrow-up"
          bg={c.ink}
          color="white"
          label="Send message"
          disabled={!draft.trim()}
          onPress={submit}
        />
      </View>
      {!!panel && (
        <Sheet title={panel} close={() => open("")}>
          {panel === "Emoji" ? (
            <View style={[s.row, { flexWrap: "wrap" }]}>
              {[
                "😂",
                "😭",
                "🫶",
                "💀",
                "❤️",
                "🤣",
                "🥹",
                "✨",
                "👀",
                "🔥",
                "🥰",
                "🙃",
              ].map((e) => (
                <Button
                  key={e}
                  style={{ padding: 7 }}
                  onPress={() => {
                    set(draft + e);
                    open("");
                  }}
                >
                  <T size={30}>{e}</T>
                </Button>
              ))}
            </View>
          ) : (
            <MemePicker
              select={(n) => {
                send(id, "Shared a meme", n);
                open("");
              }}
            />
          )}
        </Sheet>
      )}
    </>
  );
}
export function Conversation({
  id,
  anonymous = false,
  embedded = false,
  actions,
  onExit = back,
}: {
  id: number;
  anonymous?: boolean;
  embedded?: boolean;
  actions?: ReactNode;
  onExit?: () => void;
}) {
  const { threads, unread, blocked, activity } = useApp(),
    typing = useTyping((s) => s[id]),
    ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const focused = useIsFocused();
  useEffect(() => {
    if (focused && unread.includes(id))
      patch({ unread: unread.filter((i) => i !== id) });
  }, [id, unread, focused]);
  if (!people[id] || blocked.includes(id))
    return (
      <View>
        <Circle icon="chevron-back" label="Back" onPress={onExit} />
        <EmptyState text="Conversation unavailable" />
      </View>
    );
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[s.page, { flex: 1, padding: 14, gap: 10 }]}
    >
      <View style={s.row}>
        {!embedded && (
          <Circle icon="chevron-back" label="Back" onPress={onExit} />
        )}
        <UserAvatar id={id} hidden={anonymous} online={activity} />
        <View>
          <T b size={20}>
            {anonymous ? "Secret Toast" : people[id].name}
          </T>
          <T size={13} color={c.grey}>
            {typing
              ? "Typing…"
              : activity && people[id].online
                ? "Online"
                : people[id].score + "% humour match"}
          </T>
        </View>
      </View>
      {actions}
      <ScrollView
        ref={ref}
        onContentSizeChange={() => ref.current?.scrollToEnd()}
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 14, paddingVertical: 14 }}
      >
        {threads[id]?.map((m, i) => <ChatBubble key={i} m={m} />) || (
          <EmptyState text="Break the ice with a favourite meme." />
        )}
        {typing && <T color={c.grey}>Typing…</T>}
      </ScrollView>
      {anonymous && (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {prompts.map((q) => (
              <Button
                key={q}
                onPress={() => send(id, q)}
                style={{
                  backgroundColor: "#ffedf2",
                  padding: 11,
                  borderRadius: 20,
                }}
              >
                <T size={14}>{q}</T>
              </Button>
            ))}
          </ScrollView>
        </View>
      )}
      <MessageInput id={id} />
    </KeyboardAvoidingView>
  );
}
