import { useRoomStream } from "@/store/stream";
import { Attachments, MessageActions, Quote, MediaBubble } from "./ChatExtras";
import { live, mutate } from "@/store/live";
import { KeyboardFrame, scrollProps } from "./Viewport";
import { MatchProfile, ReplyPreview } from "./MatchProfile";
import { Starters } from "./ProfilePrompts";
import { View, ScrollView, TextInput, FlatList, Keyboard } from "react-native";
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
import { compatibility, useApp, patch, send, liked, useTyping } from "@/store";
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
function ChatBubble({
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
      {m.quote && <Quote quote={m.quote} id={id} />}
      {m.reply && <ReplyPreview id={id} reply={m.reply} own={!m.mine} />}
      {m.attachment ? (
        <MediaBubble m={m} />
      ) : m.meme !== undefined ? (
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
      <View
        style={[
          s.row,
          { gap: 8, alignSelf: m.mine ? "flex-end" : "flex-start" },
        ]}
      >
        <MessageActions {...{ id, m, index, respond }} />
        <T
          color={c.grey}
          size={12}
          style={{ alignSelf: m.mine ? "flex-end" : "flex-start" }}
        >
          {m.time}
        </T>
      </View>
    </Animated.View>
  );
}
function MessageInput({
  id,
  draft,
  quote,
  clear,
  set,
}: {
  quote?: Message;
  clear: () => void;
  id: number;
  draft: string;
  set: (text: string) => void;
}) {
  const [panel, open] = useState("");
  const [sending, setSending] = useState(false);
  async function submit() {
    if (!draft.trim() || sending) return;
    setSending(true);
    if (await send(id, draft.trim(), undefined, undefined, quote)) {
      set("");
      clear();
    }
    setSending(false);
  }
  return (
    <>
      {quote && (
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Quote quote={quote} id={id} />
          </View>
          <Circle icon="close" label="Cancel reply" onPress={clear} />
        </View>
      )}
      <View style={[s.row, { gap: 5, paddingVertical: 10 }]}>
        <Attachments
          {...{ id, quote, clear }}
          memes={() => open("Liked memes")}
        />
        <Circle
          icon="happy-outline"
          label="Emoji"
          onPress={() => open("Emoji")}
        />
        <TextInput
          accessibilityLabel="Message"
          style={[s.field, { flex: 1, minWidth: 0, maxHeight: 96 }]}
          editable={!sending}
          placeholder="Message…"
          multiline={draft.includes("\n")}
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
          disabled={sending || !draft.trim()}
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
                void send(id, "Shared a meme", n, undefined, quote).then(
                  (ok) => {
                    if (ok) clear();
                  },
                );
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
    mockTyping = useTyping((s) => s[id]),
    ref = useRef<FlatList<Message>>(null);
  const nearEnd = useRef(true);
  const [compact, resize] = useState(false);
  function followLatest() {
    if (nearEnd.current) ref.current?.scrollToEnd({ animated: false });
  }
  const [profile, show] = useState(false);
  const [quote, respond] = useState<Message>();
  useEffect(() => {
    respond(undefined);
    setDraft("");
  }, [id]);
  const [draft, setDraft] = useState("");
  const focused = useIsFocused();
  const stream = useRoomStream(
    id,
    focused &&
      !blocked.includes(id) &&
      (useApp.getState().matches.includes(id) || useApp.getState().date === id),
  );
  const typing = live ? stream.typing : mockTyping;
  useEffect(() => {
    if (focused && unread.includes(id)) {
      if (live) void mutate("/rooms/" + id + "/read", {});
      else patch({ unread: unread.filter((i) => i !== id) });
    }
  }, [id, unread, focused]);
  if (
    !people[id] ||
    blocked.includes(id) ||
    (live &&
      !useApp.getState().matches.includes(id) &&
      useApp.getState().date !== id)
  )
    return (
      <View>
        <Circle icon="chevron-back" label="Back" onPress={onExit} />
        <EmptyState text="Conversation unavailable" />
      </View>
    );
  return (
    <KeyboardFrame
      onLayout={(e) => resize(e.nativeEvent.layout.height < 390)}
      style={[
        s.page,
        {
          flex: 1,
          paddingHorizontal: 14,
          paddingVertical: compact ? 4 : 12,
          gap: compact ? 4 : 10,
        },
      ]}
    >
      <View style={s.row}>
        {!embedded && (
          <Circle icon="chevron-back" label="Back" onPress={onExit} />
        )}
        {anonymous ? (
          <View style={[s.row, { flex: 1 }]}>
            <UserAvatar id={id} hidden />
            <T b size={20}>
              Secret Toast
            </T>
          </View>
        ) : (
          <Button
            label={"View " + people[id].name + " profile"}
            style={[s.row, { flex: 1 }]}
            onPress={() => {
              Keyboard.dismiss();
              show(true);
            }}
          >
            <UserAvatar id={id} online={activity} />
            <View style={{ flex: 1 }}>
              <T b size={20}>
                {people[id].name}
              </T>
              <T size={13} color={c.grey}>
                {typing
                  ? "Typing…"
                  : (activity && people[id].online ? "Online · " : "") +
                    compatibility(id).score +
                    "% humour match"}
              </T>
            </View>
          </Button>
        )}
        {profile && !anonymous && (
          <MatchProfile
            id={id}
            close={() => show(false)}
            chat={() => {
              ref.current?.scrollToEnd();
            }}
          />
        )}
        {!anonymous && (
          <Starters id={id} choose={(text) => setDraft(text + draft)} />
        )}
      </View>
      {!compact && actions}
      <FlatList
        {...scrollProps}
        ref={ref}
        style={{ flex: 1 }}
        data={threads[id] ?? []}
        keyExtractor={(m, index) => id + "-" + (m.id ?? index)}
        renderItem={({ item, index }) => (
          <ChatBubble {...{ id, index, respond }} m={item} />
        )}
        contentContainerStyle={{ gap: 14, paddingVertical: 12 }}
        ListHeaderComponent={
          compact && actions ? <View>{actions}</View> : undefined
        }
        ListEmptyComponent={
          <EmptyState text="Break the ice with a favourite meme." />
        }
        ListFooterComponent={typing ? <T color={c.grey}>Typing…</T> : undefined}
        onScroll={({ nativeEvent: e }) => {
          nearEnd.current =
            e.contentSize.height -
              e.layoutMeasurement.height -
              e.contentOffset.y <
            90;
        }}
        onContentSizeChange={() => {
          if (threads[id]?.at(-1)?.mine) nearEnd.current = true;
          followLatest();
        }}
        onLayout={followLatest}
      />
      {anonymous && !compact && (
        <View>
          <ScrollView
            {...scrollProps}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {prompts.map((q) => (
              <Button
                key={q}
                onPress={() =>
                  void send(id, q, undefined, undefined, quote).then((ok) => {
                    if (ok) respond(undefined);
                  })
                }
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
      <MessageInput
        key={id}
        quote={quote}
        clear={() => respond(undefined)}
        id={id}
        draft={draft}
        set={(text) => {
          setDraft(text);
          stream.notify(text);
        }}
      />
    </KeyboardFrame>
  );
}
