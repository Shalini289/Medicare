import { api } from "@/utils/api";

export const checkSymptoms = (symptoms, language = "hi") =>
  api("/api/ai/symptoms", "POST", { symptoms, language });
