import { useEffect, useRef, useState } from "react";
import type { Channel, StreamChat } from "stream-chat";
import { live, request, refresh } from "./live";

type Session = {
  key: string;
  userId: string;
  channelId: string;
  token: string;
};
export function useRoomStream(id: number, enabled: boolean) {
  const channel = useRef<Channel | null>(null);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    setTyping(false);
    if (!live || !enabled) return;
    let disposed = false;
    let client: StreamChat | undefined;
    let timeout: ReturnType<typeof setTimeout>;
    let timer: ReturnType<typeof setTimeout>;
    const get = async (): Promise<Session> =>
      request("/rooms/" + id + "/stream", "POST", {});
    async function join() {
      const session = await get();
      if (disposed || !session.key) return;
      const { StreamChat } = await import("stream-chat");
      if (disposed) return;
      const chat = (client = new StreamChat(session.key));
      let first = true;
      await chat.connectUser({ id: session.userId }, async () => {
        if (disposed) throw Error("Chat closed");
        if (first) {
          first = false;
          return session.token;
        }
        const next = await get();
        if (next.userId !== session.userId) throw Error("Account changed");
        return next.token;
      });
      if (disposed) {
        await chat.disconnectUser();
        return;
      }
      const room = chat.channel("messaging", session.channelId);
      room.on((event) => {
        if (disposed || ("user" in event && event.user?.id === session.userId))
          return;
        if (event.type === "typing.start") {
          setTyping(true);
          clearTimeout(timeout);
          timeout = setTimeout(() => setTyping(false), 5000);
        }
        if (event.type === "typing.stop" || event.type === "message.new")
          setTyping(false);
        if (
          event.type.startsWith("reaction.") ||
          event.type === "message.new" ||
          event.type === "channel.deleted"
        ) {
          clearTimeout(timer);
          timer = setTimeout(() => void refresh(), 100);
          if (event.type === "message.new")
            void room.markRead().catch(() => {});
        }
      });
      await room.watch();
      if (disposed) return;
      channel.current = room;
      await room.markRead();
    }
    void join().catch(() => {
      if (!disposed) console.warn("Using Giggle chat sync");
    });
    return () => {
      disposed = true;
      clearTimeout(timeout);
      clearTimeout(timer);
      channel.current = null;
      void client?.disconnectUser().catch(() => {});
    };
  }, [id, enabled]);
  function notify(text: string) {
    const room = channel.current;
    if (room)
      void (text ? room.keystroke() : room.stopTyping()).catch(() => {});
  }
  return { typing, notify };
}
