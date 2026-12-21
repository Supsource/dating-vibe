import { liveProfiles } from "@/data/matches";
import { useState } from "react";
import { View, TextInput } from "react-native";
import { Prompt, questions, matchPrompts } from "@/data/profile";
import { Button, Circle, Sheet, PrimaryButton, T, s, c } from "./ui";
export function PromptCard({ item }: { item: Prompt }) {
  return (
    <View style={[s.tile, { width: "100%" }]}>
      <T b size={15} color="#b52250">
        {item.question}
      </T>
      <T b size={22}>
        {item.answer}
      </T>
    </View>
  );
}
export function PromptEditor({
  items,
  change,
}: {
  items: Prompt[];
  change: (items: Prompt[]) => void;
}) {
  const [index, set] = useState(-1);
  return (
    <>
      <T b size={20}>
        Conversation starters · {items.length}/3
      </T>
      {items.map((item, i) => (
        <View key={item.question} style={{ gap: 8 }}>
          <View style={s.row}>
            <Button
              style={{ flex: 1, alignItems: "flex-start" }}
              label={"Change prompt " + (i + 1)}
              onPress={() => set(i)}
            >
              <T b color="#b52250">
                {item.question} ▾
              </T>
            </Button>
            <Circle
              icon="close"
              label={"Remove prompt " + (i + 1)}
              onPress={() => change(items.filter((_, n) => i !== n))}
            />
          </View>
          <TextInput
            style={[s.field, { minHeight: 76 }]}
            accessibilityLabel={"Answer " + (i + 1)}
            multiline
            maxLength={180}
            value={item.answer}
            placeholder="Give them something to ask about…"
            onChangeText={(answer) =>
              change(
                items.map((old, n) => (n === i ? { ...item, answer } : old)),
              )
            }
          />
        </View>
      ))}
      {items.length < 3 && (
        <PrimaryButton
          light
          title="Add prompt"
          onPress={() => set(items.length)}
        />
      )}
      {index >= 0 && (
        <Sheet title="Pick a prompt" close={() => set(-1)}>
          {questions
            .filter((q) => !items.some((t) => t.question === q))
            .map((question) => (
              <Button
                key={question}
                style={[s.tile, { alignItems: "flex-start" }]}
                onPress={() => {
                  const next = items.slice();
                  next[index] = { question, answer: "" };
                  change(next);
                  set(-1);
                }}
              >
                <T b>{question}</T>
              </Button>
            ))}
        </Sheet>
      )}
    </>
  );
}
export function Starters({
  id,
  choose,
}: {
  id: number;
  choose: (text: string) => void;
}) {
  const [open, set] = useState(false);
  const starters = liveProfiles[id]?.prompts ?? matchPrompts(id);
  if (!starters.length) return null;
  return (
    <>
      <Circle
        label="Conversation starters"
        icon="chatbubbles-outline"
        onPress={() => set(true)}
      />
      {open && (
        <Sheet title="Break the ice" close={() => set(false)}>
          <T color={c.grey}>Tap a profile answer to start a reply.</T>
          {starters.map((item) => (
            <Button
              key={item.question}
              onPress={() => {
                choose("“" + item.answer + "”\n");
                set(false);
              }}
            >
              <PromptCard item={item} />
            </Button>
          ))}
        </Sheet>
      )}
    </>
  );
}
