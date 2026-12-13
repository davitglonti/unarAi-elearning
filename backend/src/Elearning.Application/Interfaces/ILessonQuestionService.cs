using Elearning.Application.DTOs;

namespace Elearning.Application.Interfaces;

public interface ILessonQuestionService
{
    Task<List<LessonQuestionDto>> GetLessonQuestionsAsync(Guid lessonId, Guid userId, CancellationToken cancellationToken = default);
    Task<LessonQuestionDto> AddLessonQuestionAsync(Guid lessonId, Guid userId, CreateLessonQuestionDto dto, CancellationToken cancellationToken = default);
    Task<LessonQuestionDto> UpdateLessonQuestionAsync(Guid lessonId, Guid questionId, Guid userId, UpdateLessonQuestionDto dto, CancellationToken cancellationToken = default);
    Task<bool> DeleteLessonQuestionAsync(Guid lessonId, Guid questionId, Guid userId, bool isAdmin = false, CancellationToken cancellationToken = default);
}
