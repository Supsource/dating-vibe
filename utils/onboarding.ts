export const genders = [
  "Woman",
  "Man",
  "Non-binary",
  "Another gender",
  "Prefer not to say",
] as const;
export const categories = [
  "Dating",
  "Relatable",
  "Sarcasm",
  "Brainrot",
  "Wholesome",
  "Absurd",
  "Desi",
  "Food",
  "Pets",
  "Work",
  "Friends",
  "Introvert",
  "Gym",
  "Music",
  "Tech",
  "Travel",
] as const;

export function ageFromDate(iso: string, today = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const birth = new Date(iso + "T00:00:00Z");
  if (
    !Number.isFinite(birth.getTime()) ||
    birth.toISOString().slice(0, 10) !== iso
  )
    return null;
  const current = today.toISOString().slice(0, 10);
  return (
    Number(current.slice(0, 4)) -
    Number(iso.slice(0, 4)) -
    Number(current.slice(5) < iso.slice(5))
  );
}
