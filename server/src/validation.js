import { genders, categories } from "../../utils/onboarding.ts";
import { z } from "zod";
export function requireThat(ok, status = 400, message = "Invalid request") {
  if (!ok) throw Object.assign(new Error(message), { http: status });
}
const short = z.string().trim().max(80);
const age = z
  .string()
  .regex(/^\d+$/)
  .refine((n) => +n >= 18 && +n <= 100);
const prompt = z.strictObject({
  question: short.min(1),
  answer: z.string().trim().min(1).max(180),
});
const meme = z.int().min(0).max(2147483647);
export const profile = z.strictObject({
  onboarding: z
    .strictObject({
      gender: z.enum(genders),
      birthDate: z.iso.date(),
      phone: z.string().regex(/^\+?[0-9]{7,15}$/),
      categories: z.array(z.enum(categories)).min(1).max(categories.length),
    })
    .optional(),
  name: short.min(1),
  age,
  bio: z.string().trim().max(200),
  location: short,
  school: short,
  job: short,
  workplace: short,
  interests: short,
  photos: z.array(z.uuid()).max(8),
  voice: z.uuid().nullable(),
  answers: z.array(prompt).max(3),
});
export const settings = z.strictObject({
  preferences: z
    .strictObject({
      min: age,
      max: age,
      distance: z
        .string()
        .regex(/^\d+$/)
        .refine((n) => +n >= 1 && +n <= 500),
    })
    .refine((p) => +p.min <= +p.max)
    .optional(),
  activity: z.boolean().optional(),
  alerts: z.boolean().optional(),
  visible: z.boolean().optional(),
});
export const reaction = z.strictObject({ meme, like: z.boolean() });
export const message = z
  .strictObject({
    text: z.string().trim().max(2000),
    attachment: z.uuid().optional(),
    quoted: z.int().positive().optional(),
    meme: meme.optional(),
    reply: z
      .discriminatedUnion("kind", [
        z.strictObject({
          kind: z.literal("photo"),
          index: z.int().min(0).max(7),
        }),
        z.strictObject({ kind: z.literal("prompt"), item: prompt }),
      ])
      .optional(),
  })
  .refine((v) => !v.attachment || (!v.reply && v.meme === undefined))
  .refine((v) => (v.meme === undefined ? !!v.text : !v.reply));
export const safety = z
  .strictObject({
    blocked: z.boolean().optional(),
    report: z.enum(["Spam", "Harassment", "Impersonation", "Other"]).optional(),
  })
  .refine((v) => Object.keys(v).length > 0);
export const roomId = z.coerce.number().int().positive().max(2147483647);
