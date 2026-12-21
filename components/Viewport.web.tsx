import { PropsWithChildren, useEffect, useState } from "react";
import { ScrollView, View, ViewProps } from "react-native";

// Mobile browsers can shrink the visual viewport without resizing the layout.
export function AppViewport({ children }: PropsWithChildren) {
  const [bounds, setBounds] = useState<{ height: number; top: number }>();
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    function sync() {
      if (!viewport || viewport.scale !== 1) return;
      setBounds({ height: viewport.height, top: viewport.offsetTop });
    }
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
    };
  }, []);
  // Wait for the new scroll container size to commit before moving the caret.
  useEffect(() => {
    let frame = 0;
    function reveal() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const field = document.activeElement;
        if (field instanceof HTMLElement && field.matches("textarea,input")) {
          field.style.scrollMarginBlock = "16px";
          field.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      });
    }
    reveal();
    document.addEventListener("focusin", reveal);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", reveal);
    };
  }, [bounds]);
  return (
    <View style={bounds ? { ...bounds, overflow: "hidden" } : { flex: 1 }}>
      {children}
    </View>
  );
}
export function KeyboardFrame({ style, ...props }: ViewProps) {
  return (
    <View style={{ flex: 1, minHeight: 0, minWidth: 0 }}>
      <View style={[{ flex: 1 }, style]} {...props} />
    </View>
  );
}
export const FormScroll = ScrollView;
export const scrollProps = { keyboardShouldPersistTaps: "handled" } as const;
export const ModalViewport = AppViewport;
