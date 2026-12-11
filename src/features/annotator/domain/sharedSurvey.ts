export const MAX_SURVEY_LOCATION_LENGTH = 80;
export const MAX_SURVEY_BYTES = 40 * 1024 * 1024;

export interface SurveyLocation {
  site: string;
  floor: string;
}

export interface SurveySummary extends SurveyLocation {
  id: string;
  title: string;
  updatedAt: string;
  revision: string;
}
