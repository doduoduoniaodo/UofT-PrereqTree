import { describe, expect, it } from 'vitest';
import { courseStatus, equivalentSource, satisfiedSet } from './catalog';
import { formatReq } from './prereq';
import { catalogOf, course } from './testing';

describe('equivalent courses', () => {
  const cat = catalogOf(
    // same course on three campuses (exclusion links + same subject, level and number)
    course('CSC148H1', '', 'CSC111H1, CSC148H5, CSCA48H3'),
    course('CSC148H5', '', 'CSC148H1'),
    course('CSCA48H3', '', 'CSC148H1'),
    // same campus, different number, mutual exclusion: overlapping courses, NOT equivalent
    course('CSC111H1', '', 'CSC148H1'),
    // different campuses, different numbers, mutual exclusion: equivalent
    course('CSC312H5', '', 'CSCC11H3'),
    course('CSCC11H3', '', 'CSC312H5'),
    // different numbers, only a one-way exclusion: not equivalent
    course('CSC320H1', '', 'CSCC11H3'),
    // a prerequisite of the other: never equivalent
    course('STA301H1', 'STAC01H3', 'STAC01H3'),
    course('STAC01H3', '', 'STA301H1'),
    // H vs Y: different length, not equivalent
    course('MAT137H5', '', 'MAT137Y5'),
    course('MAT137Y5', '', 'MAT137H5'),
    course('CSC207H1', 'CSC148H1/ CSC111H1'),
  );
  const eq = (code: string) => [...(cat.equivalents.get(code) ?? [])].sort();

  it('links the same course across campuses', () => {
    expect(eq('CSC148H1')).toEqual(['CSC148H5', 'CSCA48H3']);
    expect(eq('CSCA48H3')).toEqual(['CSC148H1']);
  });

  it('does not link different courses on the same campus', () => {
    expect(eq('CSC111H1')).toEqual([]);
  });

  it('links renumbered cross-campus courses only when both exclude each other', () => {
    expect(eq('CSC312H5')).toEqual(['CSCC11H3']);
    expect(eq('CSC320H1')).toEqual([]);
  });

  it('never links a course to its own prerequisite', () => {
    expect(eq('STA301H1')).toEqual([]);
  });

  it('never links half-year and full-year courses', () => {
    expect(eq('MAT137H5')).toEqual([]);
  });

  it('counts an equivalent as satisfied, with its own status', () => {
    const done = new Set(['CSC148H5']);
    expect(satisfiedSet(cat, done).has('CSC148H1')).toBe(true);
    expect(courseStatus(cat, 'CSC148H5', done)).toBe('completed');
    expect(courseStatus(cat, 'CSC148H1', done)).toBe('equivalent');
    expect(equivalentSource(cat, 'CSC148H1', done)).toBe('CSC148H5');
    expect(courseStatus(cat, 'CSC207H1', done)).toBe('available');
  });

  it('returns the same satisfied set for the same completed set (cached)', () => {
    const done = new Set(['CSC148H5']);
    expect(satisfiedSet(cat, done)).toBe(satisfiedSet(cat, done));
  });
});

describe('buildCatalog', () => {
  const cat = catalogOf(course('CSC263H1'), course('CSC373H1', 'CSC263H or CSC265H'), course('CSC999H1', 'MAT137Y1'));

  it('resolves codes without a campus digit to a course that exists', () => {
    expect(formatReq(cat.courses.get('CSC373H1')!.req)).toBe('CSC263H1 OR CSC265H');
  });

  it('indexes which courses each course leads to', () => {
    expect(cat.unlocks.get('CSC263H1')).toEqual(['CSC373H1']);
    expect(cat.unlocks.get('MAT137Y1')).toEqual(['CSC999H1']);
  });

  it('reports unknown and locked courses', () => {
    expect(courseStatus(cat, 'MAT137Y1', new Set())).toBe('unknown');
    expect(courseStatus(cat, 'CSC999H1', new Set())).toBe('locked');
    expect(courseStatus(cat, 'CSC999H1', new Set(['MAT137Y1']))).toBe('available');
  });
});

describe('recommended preparation', () => {
  it('is parsed like a prerequisite but never required', () => {
    const cat = catalogOf(course('TGT400H1', '', '', { recommended: 'REC300H1/ REC310H1; some programming experience' }), course('REC300H1'));
    const c = cat.courses.get('TGT400H1')!;
    expect(formatReq(c.recReq)).toBe('REC300H1 OR REC310H1');
    expect(c.recReq?.notes).toEqual([{ text: 'Some programming experience', mode: 'also' }]);
    expect(courseStatus(cat, 'TGT400H1', new Set())).toBe('available');
  });
});

describe('renumbered courses ("Previous Course Number")', () => {
  const cat = catalogOf(
    course('ABP102Y1', '', '', { previous: ['WDW102Y1', 'JWU100Y1'] }),
    // still names the retired number
    course('ABP200H1', 'WDW102Y1'),
    // a retired number claimed by two current courses is ambiguous: left alone
    course('NEW101H1', '', '', { previous: ['OLD100Y1'] }),
    course('NEW102H1', '', '', { previous: ['OLD100Y1'] }),
    course('XYZ300H1', 'OLD100Y1'),
    // lists both the current and the retired number of the same course
    course('ARH205H1', '', '', { previous: ['ARH305H1'] }),
    course('ANT406H1', 'ANT200Y1, ARH205H1/ ARH305H1'),
  );

  it('points prerequisites that name the old number at the current course', () => {
    expect(formatReq(cat.courses.get('ABP200H1')!.req)).toBe('ABP102Y1');
    expect(cat.unlocks.get('ABP102Y1')).toEqual(['ABP200H1']);
  });

  it('counts a course taken under its old number, and the other way round', () => {
    expect(courseStatus(cat, 'ABP102Y1', new Set(['JWU100Y1']))).toBe('equivalent');
    expect(equivalentSource(cat, 'ABP102Y1', new Set(['JWU100Y1']))).toBe('JWU100Y1');
    expect(satisfiedSet(cat, new Set(['ABP102Y1'])).has('WDW102Y1')).toBe(true);
    expect(courseStatus(cat, 'ABP200H1', new Set(['WDW102Y1']))).toBe('available');
  });

  it('shows a course once when both its numbers are listed', () => {
    expect(formatReq(cat.courses.get('ANT406H1')!.req)).toBe('ANT200Y1 AND ARH205H1');
  });

  it('leaves a number shared by several current courses as it is', () => {
    expect(cat.renamed.has('OLD100Y1')).toBe(false);
    expect(formatReq(cat.courses.get('XYZ300H1')!.req)).toBe('OLD100Y1');
  });
});
