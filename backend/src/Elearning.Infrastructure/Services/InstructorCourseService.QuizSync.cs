using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class InstructorCourseService
{
    private async Task UpsertLessonQuizAsync(Lesson lesson, CreateLessonQuizDto quizDto, DateTime now)
    {
        if (lesson.Quiz == null && _context.Entry(lesson).State != EntityState.Added)
        {
            // Quizzes.LessonId has a unique index without a soft-delete filter, so inspect soft-deleted slots too
            lesson.Quiz = await _context.Quizzes
                .IgnoreQueryFilters()
                .Include(q => q.Questions)
                    .ThenInclude(qu => qu.Options)
                .FirstOrDefaultAsync(q => q.LessonId == lesson.Id);
        }

        var title = string.IsNullOrWhiteSpace(quizDto.Title) ? $"{lesson.Title} Quiz" : quizDto.Title.Trim();
        var description = quizDto.Description ?? "Test your understanding of this lecture.";
        var passingScore = NormalizePassingScore(quizDto.PassingScorePercentage);

        if (lesson.Quiz == null)
        {
            lesson.Quiz = new Quiz
            {
                LessonId = lesson.Id,
                Title = title,
                Description = description,
                PassingScorePercentage = passingScore
            };
            _context.Quizzes.Add(lesson.Quiz);
        }
        else
        {
            if (lesson.Quiz.IsDeleted)
            {
                lesson.Quiz.IsDeleted = false;
                lesson.Quiz.DeletedAt = null;
            }

            lesson.Quiz.Title = title;
            lesson.Quiz.Description = description;
            lesson.Quiz.PassingScorePercentage = passingScore;
        }

        var activeQuestions = lesson.Quiz.Questions.Where(q => !q.IsDeleted).ToList();
        var incomingQuestionIds = quizDto.Questions
            .Where(q => q.Id.HasValue && q.Id.Value != Guid.Empty)
            .Select(q => q.Id!.Value)
            .ToHashSet();

        foreach (var existingQuestion in activeQuestions)
        {
            if (!incomingQuestionIds.Contains(existingQuestion.Id))
            {
                SoftDeleteQuestion(existingQuestion, now);
            }
        }

        int qIdx = 1;
        foreach (var qDto in quizDto.Questions)
        {
            QuizQuestion? question = null;
            if (qDto.Id.HasValue && qDto.Id.Value != Guid.Empty)
            {
                question = activeQuestions.FirstOrDefault(q => q.Id == qDto.Id.Value);
            }

            if (question != null)
            {
                question.QuestionText = (qDto.QuestionText ?? string.Empty).Trim();
                question.Explanation = qDto.Explanation ?? string.Empty;
                question.OrderIndex = qIdx++;

                UpsertQuestionOptions(question, qDto.Options ?? new List<CreateQuizOptionDto>(), now);
            }
            else
            {
                var newQuestion = new QuizQuestion
                {
                    QuizId = lesson.Quiz.Id,
                    QuestionText = (qDto.QuestionText ?? string.Empty).Trim(),
                    Explanation = qDto.Explanation ?? string.Empty,
                    OrderIndex = qIdx++
                };

                foreach (var optDto in qDto.Options ?? new List<CreateQuizOptionDto>())
                {
                    newQuestion.Options.Add(new QuizOption
                    {
                        QuizQuestionId = newQuestion.Id,
                        OptionText = (optDto.OptionText ?? string.Empty).Trim(),
                        IsCorrect = optDto.IsCorrect
                    });
                }

                lesson.Quiz.Questions.Add(newQuestion);
                _context.QuizQuestions.Add(newQuestion);
            }
        }
    }

    private void UpsertQuestionOptions(QuizQuestion question, List<CreateQuizOptionDto> incomingOptions, DateTime now)
    {
        var activeOptions = question.Options.Where(o => !o.IsDeleted).ToList();
        var incomingOptionIds = incomingOptions
            .Where(o => o.Id.HasValue && o.Id.Value != Guid.Empty)
            .Select(o => o.Id!.Value)
            .ToHashSet();

        foreach (var existingOpt in activeOptions)
        {
            if (!incomingOptionIds.Contains(existingOpt.Id))
            {
                existingOpt.IsDeleted = true;
                existingOpt.DeletedAt = now;
            }
        }

        foreach (var optDto in incomingOptions)
        {
            QuizOption? option = null;
            if (optDto.Id.HasValue && optDto.Id.Value != Guid.Empty)
            {
                option = activeOptions.FirstOrDefault(o => o.Id == optDto.Id.Value);
            }

            if (option != null)
            {
                option.OptionText = (optDto.OptionText ?? string.Empty).Trim();
                option.IsCorrect = optDto.IsCorrect;
            }
            else
            {
                var newOption = new QuizOption
                {
                    QuizQuestionId = question.Id,
                    OptionText = (optDto.OptionText ?? string.Empty).Trim(),
                    IsCorrect = optDto.IsCorrect
                };
                question.Options.Add(newOption);
                _context.QuizOptions.Add(newOption);
            }
        }
    }

    private static void SoftDeleteLesson(Lesson lesson, DateTime now)
    {
        if (lesson.Quiz != null)
        {
            SoftDeleteQuiz(lesson.Quiz, now);
        }

        if (!lesson.IsDeleted)
        {
            lesson.IsDeleted = true;
            lesson.DeletedAt = now;
        }
    }

    private static void SoftDeleteQuiz(Quiz quiz, DateTime now)
    {
        if (!quiz.IsDeleted)
        {
            quiz.IsDeleted = true;
            quiz.DeletedAt = now;
        }

        foreach (var question in quiz.Questions.Where(q => !q.IsDeleted))
        {
            SoftDeleteQuestion(question, now);
        }
    }

    private static void SoftDeleteQuestion(QuizQuestion question, DateTime now)
    {
        if (!question.IsDeleted)
        {
            question.IsDeleted = true;
            question.DeletedAt = now;
        }

        foreach (var opt in question.Options.Where(o => !o.IsDeleted))
        {
            opt.IsDeleted = true;
            opt.DeletedAt = now;
        }
    }

    private static int NormalizePassingScore(int passingScorePercentage) =>
        passingScorePercentage <= 0 ? 70 : Math.Clamp(passingScorePercentage, 1, 100);
}
