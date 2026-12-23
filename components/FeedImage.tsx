import { Image, useImage } from "expo-image";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Platform, StyleSheet } from "react-native";

type Props = {
  id: number;
  uri: string;
  caption: string;
  report: (id: number, status: "ready" | "failed" | "removed") => void;
};

type SourceProps = {
  uri: string;
  caption: string;
  id: number;
  onDisplay: () => void;
  onError: () => void;
};

// Hold a decoded native image for the lifetime of this keyed card. useImage
// releases its native reference when the card leaves the six-card window.
function NativeSource({ id, uri, caption, onDisplay, onError }: SourceProps) {
  const image = useImage(
    { uri, cacheKey: "giggle-upload-" + id },
    { maxWidth: 1080, maxHeight: 1350, onError },
  );
  if (!image) return null;
  return (
    <Image
      source={image}
      transition={0}
      contentFit="contain"
      accessibilityLabel={caption}
      style={StyleSheet.absoluteFill}
      onDisplay={onDisplay}
      onError={onError}
    />
  );
}

function WebSource({ uri, caption, onDisplay, onError }: SourceProps) {
  return (
    <Image
      source={uri}
      loading="eager"
      transition={0}
      contentFit="contain"
      accessibilityLabel={caption}
      style={StyleSheet.absoluteFill}
      onDisplay={onDisplay}
      onError={onError}
    />
  );
}
const Source = Platform.OS === "web" ? WebSource : NativeSource;

function Attempt({ id, uri, caption, onDisplay, onError }: SourceProps) {
  // Signed URLs rotate during polling. Keep the loaded source unchanged until a retry.
  const [source] = useState(uri);
  const settled = useRef(false);
  const finish = useCallback((callback: () => void) => {
    if (settled.current) return;
    settled.current = true;
    callback();
  }, []);
  useEffect(() => {
    const timeout = setTimeout(() => finish(onError), 12000);
    return () => clearTimeout(timeout);
  }, [finish, onError]);
  return (
    <Source
      id={id}
      uri={source}
      caption={caption}
      onDisplay={() => finish(onDisplay)}
      onError={() => finish(onError)}
    />
  );
}

export const FeedImage = memo(function FeedImage({
  id,
  uri,
  caption,
  report,
}: Props) {
  const [attempt, retry] = useState(0);
  const fail = useCallback(() => {
    if (attempt < 2) retry(attempt + 1);
    else report(id, "failed");
  }, [attempt, id, report]);
  useEffect(() => () => report(id, "removed"), [id, report]);
  return (
    <Attempt
      key={attempt}
      id={id}
      uri={uri}
      caption={caption}
      onDisplay={() => report(id, "ready")}
      onError={fail}
    />
  );
});
