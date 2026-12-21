import { KeyboardFrame, scrollProps } from "@/components/Viewport";
import { MatchProfile } from "@/components/MatchProfile";
import { useState } from "react";
import { View, TextInput, FlatList, Keyboard } from "react-native";
import { router } from "expo-router";
import { compatibility, useApp } from "@/store";
import { people } from "@/data";
import {
  s,
  c,
  Button,
  T,
  UserAvatar,
  EmptyState,
  ScreenHeader,
  useWideScreen,
} from "@/components/ui";
import { Conversation } from "@/components/Conversation";
function ChatListItem({
  id,
  open,
  profile,
}: {
  id: number;
  open: () => void;
  profile: () => void;
}) {
  const { unread, threads, activity } = useApp(),
    last = threads[id].at(-1)!;
  return (
    <View style={[s.row, { paddingVertical: 9 }]}>
      <Button label={"View " + people[id].name + " profile"} onPress={profile}>
        <UserAvatar id={id} size={56} online={activity} />
      </Button>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={s.row}>
          <Button
            onPress={profile}
            style={{ alignItems: "flex-start", flex: 1 }}
          >
            <T b size={18} numberOfLines={1}>
              {people[id].name}
            </T>
          </Button>
          <T b color="#b52250" size={13}>
            {compatibility(id).score}%
          </T>
          <T color={c.grey} size={12}>
            {last.time}
          </T>
        </View>
        <Button
          label={"Open chat with " + people[id].name}
          onPress={open}
          style={[s.row, { minHeight: 30 }]}
        >
          <T
            numberOfLines={1}
            style={{ flex: 1 }}
            color={unread.includes(id) ? c.ink : c.grey}
          >
            {last.mine ? "You · " : ""}
            {last.text}
          </T>
          {unread.includes(id) && (
            <View
              style={[
                s.center,
                {
                  backgroundColor: c.pink,
                  width: 21,
                  height: 21,
                  borderRadius: 12,
                },
              ]}
            >
              <T b color="white" size={12}>
                1
              </T>
            </View>
          )}
        </Button>
      </View>
    </View>
  );
}
export default function Chats() {
  const { matches, threads, blocked, activity } = useApp(),
    [q, search] = useState(""),
    [view, show] = useState(0),
    [selected, set] = useState(0),
    wide = useWideScreen();
  const ids = matches.filter(
      (i) =>
        !blocked.includes(i) &&
        people[i].name.toLowerCase().includes(q.trim().toLowerCase()),
    ),
    list = ids
      .filter((i) => threads[i])
      .sort(
        (a, b) =>
          (threads[b].at(-1)?.sentAt || 0) - (threads[a].at(-1)?.sentAt || 0) ||
          a - b,
      );
  function viewProfile(id: number) {
    Keyboard.dismiss();
    show(id);
  }
  function open(id: number) {
    Keyboard.dismiss();
    if (wide) set(id);
    else router.push(("/chat/" + id) as any);
  }
  return (
    <View
      style={{
        flex: 1,
        width: "100%",
        maxWidth: 1080,
        alignSelf: "center",
        flexDirection: "row",
      }}
    >
      <View
        style={
          wide
            ? { width: 400, borderRightWidth: 1, borderColor: c.line }
            : { flex: 1 }
        }
      >
        <KeyboardFrame>
          <View style={[s.page, { paddingBottom: 12 }]}>
            <ScreenHeader title="Chats" />
            <TextInput
              accessibilityLabel="Search conversations"
              placeholder="Search conversations"
              style={s.field}
              value={q}
              onChangeText={search}
              returnKeyType="search"
            />
          </View>
          <FlatList
            {...scrollProps}
            style={{ flex: 1 }}
            data={list}
            keyExtractor={String}
            contentContainerStyle={[s.page, { paddingTop: 4 }]}
            ListHeaderComponent={
              <View style={{ gap: c.gap }}>
                {!!ids.length && (
                  <>
                    <T b size={19}>
                      Recent matches
                    </T>
                    <FlatList
                      {...scrollProps}
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      data={ids}
                      keyExtractor={String}
                      contentContainerStyle={{ gap: 18 }}
                      renderItem={({ item: i }) => (
                        <Button
                          style={{ gap: 6 }}
                          label={"View " + people[i].name + " profile"}
                          onPress={() => viewProfile(i)}
                        >
                          <UserAvatar id={i} online={activity} size={62} />
                          <T size={14}>{people[i].name}</T>
                          <T b color="#b52250" size={12}>
                            {compatibility(i).score}% match
                          </T>
                        </Button>
                      )}
                    />
                  </>
                )}
                <T b size={19}>
                  Messages
                </T>
              </View>
            }
            renderItem={({ item: id }) => (
              <ChatListItem
                id={id}
                profile={() => viewProfile(id)}
                open={() => open(id)}
              />
            )}
            ListEmptyComponent={
              <EmptyState
                text={q ? "No conversations found" : "Say hi to a match!"}
              />
            }
          />
        </KeyboardFrame>
      </View>
      {!!view && (
        <MatchProfile id={view} close={() => show(0)} chat={() => open(view)} />
      )}
      {wide &&
        (selected &&
        !blocked.includes(selected) &&
        matches.includes(selected) ? (
          <Conversation key={selected} embedded id={selected} />
        ) : (
          <View style={[s.center, { flex: 1 }]}>
            <T b size={26}>
              Your inbox
            </T>
            <EmptyState text="Choose a match to start chatting." />
          </View>
        ))}
    </View>
  );
}
