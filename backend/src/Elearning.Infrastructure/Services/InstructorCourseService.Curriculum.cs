using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class InstructorCourseService
{
    private static void AddInitialCurriculum(Course course, List<CreateFullSectionDto>? sections)
    {
        // Add sections and lessons if provided
        int sectionOrder = 1;
        if (sections != null && sections.Count > 0)
        {
            foreach (var sDto in sections)
            {
                var section = new Section
                {
                    Title = string.IsNullOrWhiteSpace(sDto.Title) ? $"Module {sectionOrder}" : sDto.Title.Trim(),
                    OrderIndex = sDto.OrderIndex > 0 ? sDto.OrderIndex : sectionOrder++
                };

                int lessonOrder = 1;
                if (sDto.Lessons != null && sDto.Lessons.Count > 0)
                {
                    foreach (var lDto in sDto.Lessons)
                    {
                        var lesson = new Lesson
                        {
                            Title = string.IsNullOrWhiteSpace(lDto.Title) ? $"Lesson {lessonOrder}" : lDto.Title.Trim(),
                            VideoUrl = string.IsNullOrWhiteSpace(lDto.VideoUrl)
                                ? null
                                : lDto.VideoUrl.Trim(),
                            DurationMinutes = lDto.DurationMinutes > 0 ? lDto.DurationMinutes : 15,
                            ContentText = lDto.ContentText ?? string.Empty,
                            IsFreePreview = lDto.IsFreePreview,
                            LessonType = string.IsNullOrWhiteSpace(lDto.LessonType) ? "Video" : lDto.LessonType,
                            OrderIndex = lDto.OrderIndex > 0 ? lDto.OrderIndex : lessonOrder++,
                            ResourcesJson = lDto.Resources != null && lDto.Resources.Count > 0
                                ? System.Text.Json.JsonSerializer.Serialize(lDto.Resources)
                                : null
                        };

                        if (lDto.Quiz != null && lDto.Quiz.Questions != null && lDto.Quiz.Questions.Count > 0)
                        {
                            var quiz = new Quiz
                            {
                                LessonId = lesson.Id,
                                Title = string.IsNullOrWhiteSpace(lDto.Quiz.Title) ? $"{lesson.Title} Quiz" : lDto.Quiz.Title.Trim(),
                                Description = lDto.Quiz.Description ?? "Test your understanding of this lecture.",
                                PassingScorePercentage = lDto.Quiz.PassingScorePercentage > 0 ? lDto.Quiz.PassingScorePercentage : 70
                            };

                            int qIdx = 1;
                            foreach (var qDto in lDto.Quiz.Questions)
                            {
                                var question = new QuizQuestion
                                {
                                    QuizId = quiz.Id,
                                    QuestionText = qDto.QuestionText.Trim(),
                                    Explanation = qDto.Explanation ?? string.Empty,
                                    OrderIndex = qIdx++
                                };

                                foreach (var optDto in qDto.Options)
                                {
                                    question.Options.Add(new QuizOption
                                    {
                                        QuizQuestionId = question.Id,
                                        OptionText = optDto.OptionText.Trim(),
                                        IsCorrect = optDto.IsCorrect
                                    });
                                }

                                quiz.Questions.Add(question);
                            }

                            lesson.Quiz = quiz;
                        }

                        section.Lessons.Add(lesson);
                    }
                }

                course.Sections.Add(section);
            }
        }
        else
        {
            var defaultSection = new Section
            {
                Title = "Module 1: Introduction & Foundations",
                OrderIndex = 1
            };
            defaultSection.Lessons.Add(new Lesson
            {
                Title = "Course Welcome & Overview",
                VideoUrl = null,
                DurationMinutes = 10,
                ContentText = "Welcome to the course. Here are the tools and prerequisites.",
                IsFreePreview = true,
                LessonType = "Video",
                OrderIndex = 1
            });
            course.Sections.Add(defaultSection);
        }
    }

    private static List<CreateFullSectionDto> MapSectionsForEdit(IEnumerable<Section> sections)
    {
        return sections
            .Where(s => !s.IsDeleted)
            .Select(s => new CreateFullSectionDto
            {
                Id = s.Id,
                Title = s.Title,
                OrderIndex = s.OrderIndex,
                Lessons = s.Lessons
                    .Where(l => !l.IsDeleted)
                    .Select(l =>
                    {
                        List<LessonResourceDto> resList = new();
                        if (!string.IsNullOrWhiteSpace(l.ResourcesJson))
                        {
                            try
                            {
                                resList = System.Text.Json.JsonSerializer.Deserialize<List<LessonResourceDto>>(
                                    l.ResourcesJson,
                                    new System.Text.Json.JsonSerializerOptions { PropertyNameCaseInsensitive = true }) ?? new();
                            }
                            catch { }
                        }

                        CreateLessonQuizDto? quizDto = null;
                        if (l.Quiz != null && !l.Quiz.IsDeleted)
                        {
                            quizDto = new CreateLessonQuizDto
                            {
                                Id = l.Quiz.Id,
                                Title = l.Quiz.Title,
                                Description = l.Quiz.Description,
                                PassingScorePercentage = l.Quiz.PassingScorePercentage,
                                Questions = l.Quiz.Questions
                                    .Where(qu => !qu.IsDeleted)
                                    .Select(qu => new CreateQuizQuestionDto
                                    {
                                        Id = qu.Id,
                                        QuestionText = qu.QuestionText,
                                        Explanation = qu.Explanation,
                                        OrderIndex = qu.OrderIndex,
                                        Options = qu.Options
                                            .Where(o => !o.IsDeleted)
                                            .Select(o => new CreateQuizOptionDto
                                            {
                                                Id = o.Id,
                                                OptionText = o.OptionText,
                                                IsCorrect = o.IsCorrect
                                            }).ToList()
                                    }).ToList()
                            };
                        }

                        return new CreateFullLessonDto
                        {
                            Id = l.Id,
                            Title = l.Title,
                            VideoUrl = l.VideoUrl,
                            DurationMinutes = l.DurationMinutes,
                            ContentText = l.ContentText,
                            IsFreePreview = l.IsFreePreview,
                            LessonType = l.LessonType ?? "Video",
                            OrderIndex = l.OrderIndex,
                            Resources = resList,
                            Quiz = quizDto
                        };
                    }).ToList()
            }).ToList();
    }

    private async Task SyncCourseCurriculumAsync(
        Course course,
        List<CreateFullSectionDto>? sections,
        DateTime now)
    {
        // Load existing sections and lessons
        var existingSections = await _context.Sections
            .Include(s => s.Quiz!)
                .ThenInclude(q => q.Questions)
                    .ThenInclude(qu => qu.Options)
            .Include(s => s.Lessons)
                .ThenInclude(l => l.Quiz!)
                    .ThenInclude(q => q.Questions)
                        .ThenInclude(qu => qu.Options)
            .Where(s => s.CourseId == course.Id)
            .ToListAsync();

        // Sync Sections and Lessons
        var incomingSections = sections ?? new List<CreateFullSectionDto>();
        var incomingSectionIds = incomingSections
            .Where(s => s.Id.HasValue && s.Id.Value != Guid.Empty)
            .Select(s => s.Id!.Value)
            .ToHashSet();

        // Soft-delete removed sections and their children without touching QuizAttempt FKs
        var sectionsToRemove = existingSections
            .Where(s => !s.IsDeleted && !incomingSectionIds.Contains(s.Id))
            .ToList();
        foreach (var sec in sectionsToRemove)
        {
            if (sec.Quiz != null)
            {
                SoftDeleteQuiz(sec.Quiz, now);
            }

            foreach (var les in sec.Lessons.Where(l => !l.IsDeleted))
            {
                SoftDeleteLesson(les, now);
            }

            sec.IsDeleted = true;
            sec.DeletedAt = now;
        }

        // Update or Add Sections
        int sOrder = 1;
        foreach (var sDto in incomingSections)
        {
            Section? section = null;
            if (sDto.Id.HasValue && sDto.Id.Value != Guid.Empty)
            {
                section = existingSections.FirstOrDefault(s => !s.IsDeleted && s.Id == sDto.Id.Value);
            }

            if (section == null)
            {
                section = new Section
                {
                    CourseId = course.Id,
                    Title = string.IsNullOrWhiteSpace(sDto.Title) ? $"Module {sOrder}" : sDto.Title.Trim(),
                    OrderIndex = sDto.OrderIndex > 0 ? sDto.OrderIndex : sOrder
                };
                _context.Sections.Add(section);
            }
            else
            {
                section.Title = string.IsNullOrWhiteSpace(sDto.Title) ? $"Module {sOrder}" : sDto.Title.Trim();
                section.OrderIndex = sDto.OrderIndex > 0 ? sDto.OrderIndex : sOrder;
            }
            sOrder++;

            // Sync Lessons for this section
            var incomingLessons = sDto.Lessons ?? new List<CreateFullLessonDto>();
            var incomingLessonIds = incomingLessons
                .Where(l => l.Id.HasValue && l.Id.Value != Guid.Empty)
                .Select(l => l.Id!.Value)
                .ToHashSet();

            var lessonsToRemove = section.Lessons
                .Where(l => !l.IsDeleted && !incomingLessonIds.Contains(l.Id))
                .ToList();
            foreach (var les in lessonsToRemove)
            {
                SoftDeleteLesson(les, now);
            }

            int lOrder = 1;
            foreach (var lDto in incomingLessons)
            {
                Lesson? lesson = null;
                if (lDto.Id.HasValue && lDto.Id.Value != Guid.Empty)
                {
                    lesson = section.Lessons.FirstOrDefault(l => !l.IsDeleted && l.Id == lDto.Id.Value);
                }

                if (lesson == null)
                {
                    lesson = new Lesson
                    {
                        SectionId = section.Id,
                        Title = string.IsNullOrWhiteSpace(lDto.Title) ? $"Lesson {lOrder}" : lDto.Title.Trim(),
                        VideoUrl = string.IsNullOrWhiteSpace(lDto.VideoUrl)
                            ? null
                            : lDto.VideoUrl.Trim(),
                        DurationMinutes = lDto.DurationMinutes > 0 ? lDto.DurationMinutes : 15,
                        ContentText = lDto.ContentText ?? string.Empty,
                        IsFreePreview = lDto.IsFreePreview,
                        LessonType = string.IsNullOrWhiteSpace(lDto.LessonType) ? "Video" : lDto.LessonType,
                        OrderIndex = lDto.OrderIndex > 0 ? lDto.OrderIndex : lOrder,
                        ResourcesJson = lDto.Resources != null && lDto.Resources.Count > 0
                            ? System.Text.Json.JsonSerializer.Serialize(lDto.Resources)
                            : null
                    };
                    _context.Lessons.Add(lesson);
                }
                else
                {
                    lesson.Title = string.IsNullOrWhiteSpace(lDto.Title) ? $"Lesson {lOrder}" : lDto.Title.Trim();
                    lesson.VideoUrl = string.IsNullOrWhiteSpace(lDto.VideoUrl)
                        ? null
                        : lDto.VideoUrl.Trim();
                    lesson.DurationMinutes = lDto.DurationMinutes > 0 ? lDto.DurationMinutes : 15;
                    lesson.ContentText = lDto.ContentText ?? string.Empty;
                    lesson.IsFreePreview = lDto.IsFreePreview;
                    lesson.LessonType = string.IsNullOrWhiteSpace(lDto.LessonType) ? "Video" : lDto.LessonType;
                    lesson.OrderIndex = lDto.OrderIndex > 0 ? lDto.OrderIndex : lOrder;
                    lesson.ResourcesJson = lDto.Resources != null && lDto.Resources.Count > 0
                        ? System.Text.Json.JsonSerializer.Serialize(lDto.Resources)
                        : null;
                }

                if (lDto.Quiz != null && lDto.Quiz.Questions != null && lDto.Quiz.Questions.Count > 0)
                {
                    await UpsertLessonQuizAsync(lesson, lDto.Quiz, now);
                }
                else if (lesson.Quiz != null)
                {
                    SoftDeleteQuiz(lesson.Quiz, now);
                }
                lOrder++;
            }
        }
    }
}
