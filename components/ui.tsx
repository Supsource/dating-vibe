import { SafeAreaView } from "react-native-safe-area-context";
import { FormScroll, scrollProps } from "./Viewport";
import React from "react";
import {
  ActivityIndicator,
  Text,
  View,
  Pressable,
  ScrollView,
  StyleSheet,
  Modal,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import I from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { people } from "@/data";
import { live } from "@/store/live";
import { compatibility, useApp } from "@/store";
import Animated, {
  FadeInDown,
  useReducedMotion,
} from "react-native-reanimated";
export const c = {
  ink: "#111114",
  grey: "#696973",
  soft: "#f5f5f7",
  pink: "#ff416d",
  blue: "#2187fa",
  line: "#ededf0",
  radius: 24,
  gap: 16,
  icon: 23,
  button: 52,
  duration: 210,
  shadow: "0 10px 32px rgba(28,21,38,0.10)",
};
export const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  center: { alignItems: "center", justifyContent: "center" },
  page: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    padding: 22,
    gap: c.gap,
  },
  field: {
    backgroundColor: c.soft,
    padding: 15,
    borderRadius: 16,
    color: c.ink,
    fontFamily: "DM",
    fontSize: 16,
  },
  tile: {
    padding: 20,
    gap: 12,
    borderRadius: c.radius,
    backgroundColor: c.soft,
  },
});
export const useWideScreen = () => useWindowDimensions().width >= 850;
export function T({
  size = 16,
  b = false,
  color = c.ink,
  center,
  style,
  ...p
}: React.ComponentProps<typeof Text> & {
  size?: number;
  b?: boolean;
  color?: string;
  center?: boolean;
}) {
  return (
    <Text
      {...p}
      style={[
        {
          fontFamily: b ? "Bold" : "DM",
          fontSize: size,
          color,
          letterSpacing: -size * 0.024,
          textAlign: center ? "center" : "auto",
        },
        style,
      ]}
    />
  );
}
export type Icon = React.ComponentProps<typeof I>["name"];
export function Button({
  onPress,
  children,
  label,
  style,
  disabled,
}: React.PropsWithChildren<{
  onPress: () => void;
  label?: string;
  style?: import("react-native").StyleProp<import("react-native").ViewStyle>;
  disabled?: boolean;
}>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.center,
        style,
        pressed && { transform: [{ scale: 0.95 }], opacity: 0.75 },
        disabled && { opacity: 0.45 },
      ]}
    >
      {children}
    </Pressable>
  );
}
export function Circle({
  icon,
  label,
  onPress,
  size = 44,
  color = c.ink,
  bg = c.soft,
  n = c.icon,
  raised = false,
  disabled = false,
}: {
  icon: Icon;
  label: string;
  onPress: () => void;
  size?: number;
  color?: string;
  bg?: string;
  n?: number;
  raised?: boolean;
  disabled?: boolean;
}) {
  return (
    <Button
      {...{ label, onPress, disabled }}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        boxShadow: raised ? c.shadow : undefined,
      }}
    >
      <I name={icon} size={n} color={color} />
    </Button>
  );
}
export function PrimaryButton({
  title,
  onPress,
  light = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  light?: boolean;
  disabled?: boolean;
}) {
  return (
    <Button
      {...{ onPress, disabled }}
      style={{
        backgroundColor: light ? c.soft : c.ink,
        minHeight: c.button,
        borderRadius: 40,
        paddingHorizontal: 18,
      }}
    >
      <T b color={light ? c.ink : "white"}>
        {title}
      </T>
    </Button>
  );
}
export function UserAvatar({
  id,
  size = 48,
  online = false,
  hidden = false,
}: {
  id: number;
  size?: number;
  online?: boolean;
  hidden?: boolean;
}) {
  const cover = useApp((s) => s.photos[0]);
  return (
    <View>
      <Image
        source={
          id === 0 && live
            ? (cover ?? null)
            : id === 0 && cover && cover !== "default"
              ? cover
              : people[id].photo
        }
        blurRadius={hidden ? 55 : 0}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: "#f5cedd",
        }}
      />
      {online && people[id].online && (
        <View
          style={{
            position: "absolute",
            bottom: 1,
            right: 1,
            width: 14,
            height: 14,
            backgroundColor: "#12bd80",
            borderRadius: 9,
            borderWidth: 2,
            borderColor: "white",
          }}
        />
      )}
    </View>
  );
}
export function HumourTag({ tag }: { tag: string }) {
  return (
    <View
      style={{
        paddingHorizontal: 13,
        paddingVertical: 7,
        borderRadius: 25,
        backgroundColor: "#ffffffeb",
      }}
    >
      <T size={13} b>
        #{tag}
      </T>
    </View>
  );
}
export function CompatibilityIndicator({ id }: { id: number }) {
  useApp((s) => s.history);
  const { score, tags } = compatibility(id);
  return (
    <View style={[s.center, { gap: 10 }]}>
      <T b color="#d02355" size={19}>
        {score}% humour match
      </T>
      {!!tags.length && (
        <View
          style={[
            s.row,
            { backgroundColor: c.soft, padding: 6, borderRadius: 25 },
          ]}
        >
          {tags.map((tag) => (
            <HumourTag key={tag} tag={tag} />
          ))}
        </View>
      )}
    </View>
  );
}
export function EmptyState({ text }: { text: string }) {
  return (
    <T center color={c.grey} style={{ padding: 22 }}>
      {text}
    </T>
  );
}
export function LoadingState() {
  return (
    <View style={[s.center, { flex: 1 }]}>
      <ActivityIndicator color={c.pink} size="large" />
    </View>
  );
}
export function back() {
  router.canGoBack() ? router.back() : router.replace("/");
}
export function ScreenHeader({
  title,
  backward = false,
  right,
}: {
  title: string;
  backward?: boolean;
  right?: React.ReactNode;
}) {
  return (
    <View style={[s.row, { minHeight: 48 }]}>
      {backward && <Circle icon="chevron-back" label="Back" onPress={back} />}
      <T b center={backward} size={backward ? 19 : 32} style={{ flex: 1 }}>
        {title}
      </T>
      {right || (backward && <View style={{ width: 44 }} />)}
    </View>
  );
}
export function Page({
  title,
  children,
  backward,
  right,
}: React.PropsWithChildren<React.ComponentProps<typeof ScreenHeader>>) {
  return (
    <FormScroll
      {...scrollProps}
      style={{ flex: 1 }}
      contentContainerStyle={s.page}
    >
      <ScreenHeader {...{ title, backward, right }} />
      {children}
    </FormScroll>
  );
}
export function Sheet({
  close,
  title,
  children,
}: React.PropsWithChildren<{ title: string; close: () => void }>) {
  const wide = useWideScreen(),
    reduce = useReducedMotion();
  return (
    <Modal
      transparent
      onRequestClose={close}
      animationType={reduce ? "none" : "fade"}
    >
      <SafeAreaView
        style={[
          s.center,
          {
            flex: 1,
            justifyContent: wide ? "center" : "flex-end",
            backgroundColor: "#12172770",
            padding: 14,
          },
        ]}
      >
        <Animated.View
          entering={reduce ? undefined : FadeInDown.duration(c.duration)}
          style={{
            width: "100%",
            maxWidth: 430,
            maxHeight: "90%",
            borderRadius: 32,
            backgroundColor: "white",
            padding: 22,
            gap: 14,
          }}
        >
          <ScreenHeader
            title={title}
            right={<Circle label="Close" icon="close" onPress={close} />}
          />
          <ScrollView
            {...scrollProps}
            contentContainerStyle={{ gap: 14, paddingBottom: 8 }}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </SafeAreaView>
    </Modal>
  );
}
