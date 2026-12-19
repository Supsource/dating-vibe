import { View } from "react-native";
import { useState } from "react";
import { MemePicker } from "@/components/Conversation";
import { MemeCard } from "@/components/Meme";
import { Page, Sheet } from "@/components/ui";
import { useApp } from "@/store";
export default function Gallery() {
  useApp((s) => s.history);
  const [id, set] = useState<number>();
  return (
    <Page title="Liked memes" backward>
      <MemePicker select={set} />
      {id !== undefined && (
        <Sheet title="Liked meme" close={() => set(undefined)}>
          <View style={{ height: 390 }}>
            <MemeCard id={id} compact />
          </View>
        </Sheet>
      )}
    </Page>
  );
}
