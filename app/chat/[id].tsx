import { useLocalSearchParams } from "expo-router";
import { Conversation } from "@/components/Conversation";
import { useApp } from "@/store";
import { Page, EmptyState } from "@/components/ui";
export default function Chat() {
  const id = Number(useLocalSearchParams().id),
    ok = useApp((s) => s.matches.includes(id));
  return ok ? (
    <Conversation id={id} />
  ) : (
    <Page title="Chats" backward>
      <EmptyState text="Chat unavailable" />
    </Page>
  );
}
