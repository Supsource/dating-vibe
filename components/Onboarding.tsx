import { requestCode, verifyCode, type Challenge } from "@/store/phone";
import { useState } from "react";
import { Keyboard, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { connection, request, saveLiveProfile } from "@/store/live";
import { ageFromDate, categories, genders } from "@/utils/onboarding";
import { FormScroll, scrollProps } from "./Viewport";
import { PhotoGrid } from "./ProfileMedia";
import { Button, Circle, PrimaryButton, T, c, s } from "./ui";

const steps = [
  ["What’s your full name?", "This is how you’ll appear to your matches."],
  ["What’s your gender?", "Choose the option that feels right for you."],
  [
    "When’s your birthday?",
    "You must be 18 or older. Only your age appears on your profile.",
  ],
  ["Where do you live?", "Enter your city or town. No street address needed."],
  [
    "What’s your phone number?",
    "Include your country code. Your number stays private.",
  ],
  ["Verification code", "Enter the six-digit code for your number."],
  [
    "Add your photos",
    "Choose up to eight photos. You can also add them later.",
  ],
  [
    "What makes you laugh?",
    "Pick one or more categories to get your feed started.",
  ],
];
export function Onboarding() {
  const [login, setLogin] = useState(false),
    [challenge, setChallenge] = useState<Challenge>({}),
    [code, setCode] = useState(""),
    [verified, setVerified] = useState("");

  const [step, go] = useState(0),
    [name, setName] = useState(""),
    [gender, setGender] = useState(""),
    [date, setDate] = useState(""),
    [city, setCity] = useState(""),
    [phone, setPhone] = useState(""),
    [photos, setPhotos] = useState<string[]>([]),
    [tags, setTags] = useState<string[]>([]),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  const serverError = connection((s) => s.error);
  const formatted = [date.slice(0, 2), date.slice(2, 4), date.slice(4)]
    .filter(Boolean)
    .join("/");
  const birthDate = formatted.split("/").reverse().join("-");
  const age = ageFromDate(birthDate);
  const number = "+" + phone.replace(/[\s()-]/g, "").replace(/^\+/, "");
  function move(n: number) {
    Keyboard.dismiss();
    warn("");
    connection.setState({ error: "" });
    go(n);
  }
  function switchMode() {
    setLogin(!login);
    setCode("");
    setChallenge({});
    setVerified("");
    move(login ? 0 : 4);
  }
  async function issue() {
    lock(true);
    warn("");
    setCode("");
    connection.setState({ error: "" });
    try {
      setChallenge(await requestCode(number, !login));
      move(5);
    } catch (e) {
      warn(e instanceof Error ? e.message : "Unable to request code.");
    } finally {
      lock(false);
    }
  }
  async function next() {
    if (busy) return;
    if (step === 0 && !name.trim()) return warn("Enter your full name.");
    if (step === 1 && !gender) return warn("Choose an option to continue.");
    if (step === 2 && (age === null || age < 18 || age > 100))
      return warn(
        "Enter a valid birthday in DD/MM/YYYY format. You must be 18–100.",
      );
    if (step === 3 && !city.trim()) return warn("Enter your city or town.");
    if (step === 4) {
      if (!/^\+[1-9]\d{6,14}$/.test(number))
        return warn("Include the country code and 7–15 digits.");
      if (verified === number && !login) return move(6);
      return issue();
    }
    if (step === 5) {
      if (code.length !== 6) return warn("Enter all six digits.");
      lock(true);
      warn("");
      connection.setState({ error: "" });
      try {
        const incomplete = await verifyCode(number, !login, challenge, code);
        if (incomplete) {
          setVerified(number);
          setCode("");
          setLogin(false);
          move(login ? 0 : 6);
        }
      } catch (e) {
        warn(e instanceof Error ? e.message : "Unable to verify code.");
      } finally {
        lock(false);
      }
      return;
    }
    if (step < 7) return move(step + 1);
    if (!tags.length) return warn("Pick at least one category.");
    lock(true);
    warn("");
    connection.setState({ error: "" });
    try {
      if (photos.length) await request("/profile/draft", "POST", {});
      await saveLiveProfile({
        name: name.trim(),
        age: String(age),
        location: city.trim(),
        photos,
        voice: "",
        bio: "",
        interests: "",
        school: "",
        job: "",
        workplace: "",
        answers: [],
        onboarding: { birthDate, gender, phone: number, categories: tags },
      });
    } catch (e) {
      warn(
        e instanceof Error
          ? e.message
          : "Couldn’t save your profile. Please try again.",
      );
    } finally {
      lock(false);
    }
  }
  const field = (label: string, value: string, change: (v: string) => void) => (
    <TextInput
      accessibilityLabel={label}
      placeholder={label}
      value={value}
      editable={!busy}
      onChangeText={(v) => {
        warn("");
        change(v);
      }}
      keyboardType={
        step === 2 ? "number-pad" : step === 4 ? "phone-pad" : "default"
      }
      autoCapitalize="words"
      maxLength={step === 2 ? 10 : step === 4 ? 22 : 80}
      style={[s.field, { fontSize: 20 }]}
      returnKeyType="next"
      onSubmitEditing={next}
    />
  );
  const index = login ? step - 4 : step;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
      <FormScroll
        key={step}
        {...scrollProps}
        contentContainerStyle={[
          s.page,
          { maxWidth: 490, flexGrow: 1, gap: 20 },
        ]}
      >
        <View style={s.row}>
          {step === 0 ? (
            <T b size={22}>
              giggle
            </T>
          ) : (
            <Circle
              icon="chevron-back"
              label="Back"
              disabled={busy}
              onPress={() =>
                login && step === 4
                  ? switchMode()
                  : move(step === 6 ? 4 : step - 1)
              }
            />
          )}
          <View style={[s.row, { flex: 1, gap: 4 }]}>
            {steps.slice(0, login ? 2 : 8).map(([label], i) => (
              <View
                key={label}
                style={{
                  flex: 1,
                  height: 5,
                  borderRadius: 4,
                  backgroundColor: i <= index ? c.pink : c.line,
                }}
              />
            ))}
          </View>
          <T b size={14}>
            {index + 1} / {login ? 2 : 8}
          </T>
        </View>
        <View style={{ gap: 10, marginTop: 18 }}>
          <T b size={31}>
            {login && step === 4 ? "Welcome back" : steps[step][0]}
          </T>
          <T color={c.grey} style={{ lineHeight: 23 }}>
            {steps[step][1]}
          </T>
        </View>
        {step === 0 && field("Full name", name, setName)}
        {step === 1 &&
          genders.map((g) => (
            <Button
              key={g}
              onPress={() => {
                setGender(g);
                warn("");
              }}
              style={[
                s.row,
                {
                  justifyContent: "space-between",
                  padding: 16,
                  borderRadius: 18,
                  backgroundColor: gender === g ? "#ffedf2" : c.soft,
                },
              ]}
            >
              <T b>{g}</T>
              <T color={gender === g ? "#ad2047" : c.grey}>
                {gender === g ? "✓" : "○"}
              </T>
            </Button>
          ))}
        {step === 2 &&
          field("DD/MM/YYYY", formatted, (v) =>
            setDate(v.replace(/\D/g, "").slice(0, 8)),
          )}
        {step === 3 && field("City or town", city, setCity)}
        {step === 4 && field("Phone number", phone, setPhone)}
        {step === 5 && (
          <>
            <T b>{number}</T>
            {!!challenge.code && (
              <View
                style={{
                  backgroundColor: "#ffedf2",
                  padding: 16,
                  borderRadius: 18,
                  gap: 6,
                }}
              >
                <T b>Test code · {challenge.code}</T>
                <T size={14}>No SMS sent. This code expires in 5 minutes.</T>
              </View>
            )}
            <TextInput
              style={[
                s.field,
                { textAlign: "center", fontSize: 26, letterSpacing: 7 },
              ]}
              accessibilityLabel="Verification code"
              placeholder="000000"
              value={code}
              editable={!busy}
              onChangeText={(v) => {
                warn("");
                setCode(v.replace(/\D/g, "").slice(0, 6));
              }}
              autoComplete="one-time-code"
              keyboardType="number-pad"
              maxLength={6}
              onSubmitEditing={next}
            />
            <Button disabled={busy} onPress={issue}>
              <T b>Resend code</T>
            </Button>
          </>
        )}
        {step === 6 && <PhotoGrid photos={photos} change={setPhotos} />}
        {step === 7 && (
          <View style={[s.row, { flexWrap: "wrap", gap: 9 }]}>
            {categories.map((tag) => {
              const selected = tags.includes(tag);
              return (
                <Button
                  key={tag}
                  disabled={busy}
                  label={tag + (selected ? ", selected" : "")}
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 13,
                    borderRadius: 28,
                    backgroundColor: selected ? c.ink : c.soft,
                  }}
                  onPress={() => {
                    warn("");
                    setTags(
                      selected ? tags.filter((t) => t !== tag) : [...tags, tag],
                    );
                  }}
                >
                  <T b color={selected ? "white" : c.ink}>
                    {selected ? "✓ " : ""}
                    {tag}
                  </T>
                </Button>
              );
            })}
          </View>
        )}
        {!!(error || serverError) && (
          <T accessibilityRole="alert" color="#aa2147">
            {error || serverError}
          </T>
        )}
        <View style={{ flex: 1 }} />
        <PrimaryButton
          title={
            busy
              ? "Please wait…"
              : step === 4 && verified !== number
                ? "Get code"
                : step === 5
                  ? login
                    ? "Log in"
                    : "Verify"
                  : step === 7
                    ? "Done"
                    : "Next"
          }
          disabled={busy}
          onPress={next}
        />
        {(step === 0 || login) && (
          <Button
            disabled={busy}
            style={{ paddingVertical: 10 }}
            onPress={switchMode}
          >
            <T b>
              {login ? "Create account" : "Already have an account? Log in"}
            </T>
          </Button>
        )}
      </FormScroll>
    </SafeAreaView>
  );
}
