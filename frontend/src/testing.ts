import { buildCatalog, type CourseData, type RawCourse } from './catalog';

/** A minimal course for test catalogs; campus comes from the code's last digit. */
export function course(code: string, prereq = '', exclusion = '', extra: Partial<RawCourse> = {}): CourseData {
  return { code, title: code, division: 'Arts and Science', prereq, exclusion, ...extra };
}

export const catalogOf = (...courses: CourseData[]) => buildCatalog(courses);
