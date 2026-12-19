import { describe, it, expect } from 'vitest';
import {
  matchRoadmapCourses,
  estimateWeeksForCourse,
  parseLearningProfile,
} from '../roadmapMatcher';

describe('roadmapMatcher', () => {
  const sampleCourses = [
    { id: 'c1', title: 'React Advanced Architecture', categoryName: 'Frontend', level: 'Advanced', averageRating: 4.9, isPublished: true, totalDurationMinutes: 600 },
    { id: 'c2', title: 'HTML & CSS Basics', categoryName: 'Frontend', level: 'Beginner', averageRating: 4.8, isPublished: true, totalDurationMinutes: 300 },
    { id: 'c3', title: 'JavaScript Fundamentals', categoryName: 'Frontend', level: 'Intermediate', averageRating: 4.7, isPublished: true, totalDurationMinutes: 480 },
    { id: 'c4', title: 'Unpublished Draft', categoryName: 'Frontend', level: 'Beginner', averageRating: 5.0, isPublished: false },
  ];

  it('filters out unpublished courses and orders matched roadmap steps sequentially by level', () => {
    const matched = matchRoadmapCourses(sampleCourses, {
      interests: ['programming'],
      level: 'Beginner',
    });

    expect(matched).toHaveLength(3);
    expect(matched.map((c) => c.id)).toEqual(['c2', 'c3', 'c1']);
    expect(matched.map((c) => c.stepNumber)).toEqual([1, 2, 3]);
  });

  it('estimates realistic completion weeks from course duration and weekly hours', () => {
    expect(estimateWeeksForCourse({ totalDurationMinutes: 600 }, 5)).toBe(2); // 10h / 5h = 2 weeks
    expect(estimateWeeksForCourse({ totalDurationMinutes: 60 }, 5)).toBe(1); // minimum 1 week
  });

  it('safely parses learning profile JSON or returns null for invalid payloads', () => {
    expect(parseLearningProfile('{"level":"Beginner"}')).toEqual({ level: 'Beginner' });
    expect(parseLearningProfile('{bad-json')).toBeNull();
    expect(parseLearningProfile(null)).toBeNull();
  });
});
