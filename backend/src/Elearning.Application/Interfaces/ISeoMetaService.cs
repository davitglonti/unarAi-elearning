namespace Elearning.Application.Interfaces;

public interface ISeoMetaService
{
    Task<string?> RenderPageHtmlAsync(string baseUrl, string requestPath, CancellationToken cancellationToken = default);
}
