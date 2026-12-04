import type { ExpertRequest } from "@/lib/AI/expert/input";
import { EXPERT_STEPS } from "@/lib/AI/expert/steps";
import type { CvSetup } from "@/app/dashboard/dashComponents/CvHome/cvSetup";
import {
  EXTRA_KINDS,
  LANGUAGE_LEVELS,
  educationTypeLabel,
  filledEducation,
  filledExperiences,
  filledExtras,
  licenseLabel,
  type AdditionalData,
  type EducationEntry,
  type PersonalInfo,
  type SkillsData,
  type WorkExperience,
} from "./cvBuilderDraft";

interface BuildArgs {
  stepIndex: number;
  setup: CvSetup | null;
  personal: PersonalInfo;
  experiences: WorkExperience[];
  education: EducationEntry[];
  skills: SkillsData;
  additional: AdditionalData;
}

// The snapshot the AI expert receives. null until a role has been chosen.
export function buildExpertRequest(args: BuildArgs): ExpertRequest | null {
  const step = EXPERT_STEPS[args.stepIndex];
  if (!step || !args.setup?.occupation) return null;

  const { setup, personal, additional } = args;

  return {
    step,
    jobCountry: personal.jobCountry,
    career: {
      occupation: setup.occupation,
      industry: setup.industry,
      experienceLevel: setup.experienceLevel,
      experienceYears: setup.experienceYears,
      cvType: setup.cvType,
    },
    // No name, email or phone: only what the expert needs
    personal: {
      headline: personal.headline,
      hasPhoto: Boolean(personal.photo),
      hasPhone: Boolean(personal.phone.trim()),
      hasLinkedin: Boolean(personal.linkedin.trim()),
      location: personal.location,
    },
    work: filledExperiences(args.experiences).map((e) => ({
      jobTitle: e.jobTitle,
      company: e.company,
      from: e.fromMonth,
      to: e.toMonth,
      current: e.current,
      location: e.location,
      description: e.description,
    })),
    education: filledEducation(args.education).map((e) => ({
      type: educationTypeLabel(e.type),
      institution: e.institution,
      field: e.field,
      status: e.status,
      from: e.fromMonth,
      to: e.toMonth,
      description: e.description,
    })),
    skills: {
      technical: args.skills.technical,
      competences: args.skills.competences,
      soft: args.skills.soft,
    },
    additional: {
      languages: additional.languages.map((l) => ({
        name: l.name,
        level: LANGUAGE_LEVELS.find((level) => level.value === l.level)?.label ?? l.level,
      })),
      licenses: additional.licenses.map((l) => ({ category: licenseLabel(l.category), extras: l.extras })),
      // Only the sections that are open, and only entries that were filled in
      optional: EXTRA_KINDS.flatMap((kind) =>
        filledExtras(additional.extras, kind).map((e) => ({
          kind,
          title: e.title,
          detail: e.detail,
          from: e.fromMonth,
          to: e.toMonth,
          current: e.current,
          description: e.description,
        }))
      ),
    },
  };
}

// The request for the Personal Information step: only what the career overview
// needs. No name, email, phone or address. null until a role and a country
// have been chosen.
export function buildPersonalExpertRequest(args: {
  setup: CvSetup | null;
  jobCountry: string;
  headline: string;
}): ExpertRequest | null {
  const { setup, jobCountry, headline } = args;
  if (!setup?.occupation || !jobCountry) return null;

  return {
    step: "personal",
    jobCountry,
    career: {
      occupation: setup.occupation,
      industry: setup.industry,
      experienceLevel: setup.experienceLevel,
      experienceYears: setup.experienceYears,
    },
    personal: { headline },
  };
}