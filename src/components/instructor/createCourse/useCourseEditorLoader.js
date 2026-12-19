import { useState, useEffect } from 'react';
import { api } from '../../../services/api';
import { mapCourseSectionsFromApi } from './courseBuilderUtils';

export function useCourseEditorLoader({
  targetCourseId,
  isEditing,
  categoryId,
  setTitle,
  setDescription,
  setCategoryId,
  setLevel,
  setPrice,
  setThumbnailUrl,
  setIsPublished,
  setApprovalStatus,
  setRejectionReason,
  setIsOpenAccess,
  setSections,
  setErrorMessage
}) {
  const [categories, setCategories] = useState([]);
  const [loadingCourse, setLoadingCourse] = useState(isEditing);

  // Load real categories from API
  useEffect(() => {
    async function loadCategories() {
      try {
        const cats = await api.courses.getCategories();
        setCategories(cats || []);
        if (cats && cats.length > 0 && !categoryId) {
          setCategoryId(cats[0].id);
        }
      } catch (err) {
        console.warn('Could not load categories:', err);
      }
    }
    loadCategories();
  }, []);

  // If in Edit Mode, fetch the full existing course structure from backend
  useEffect(() => {
    if (!targetCourseId) return;

    let isMounted = true;
    setLoadingCourse(true);

    api.instructor
      .getCourseForEdit(targetCourseId)
      .then((data) => {
        if (!isMounted || !data) return;
        setTitle(data.title || '');
        setDescription(data.description || '');
        if (data.categoryId) setCategoryId(data.categoryId);
        if (data.level) setLevel(data.level);
        if (data.price !== undefined) setPrice(String(data.price));
        if (data.thumbnailUrl) setThumbnailUrl(data.thumbnailUrl);
        setIsPublished(data.isPublished);
        setApprovalStatus(data.approvalStatus || 'Approved');
        setRejectionReason(data.rejectionReason || null);
        setIsOpenAccess(!!data.isOpenAccess);

        if (data.sections && data.sections.length > 0) {
          const mappedSections = mapCourseSectionsFromApi(data.sections);
          setSections(mappedSections);

          // Hydrate cached AI transcripts for already-analyzed lessons (0 tokens)
          const lessonsWithVideos = mappedSections
            .flatMap((s, sIdx) => (s.lessons || []).map((l, lIdx) => ({ l, sIdx, lIdx })))
            .filter(({ l }) => l.id && !String(l.id).startsWith('les-') && l.videoUrl);

          if (lessonsWithVideos.length > 0) {
            Promise.allSettled(lessonsWithVideos.map(({ l }) => api.ai.getLessonAnalysis(l.id))).then(
              (results) => {
                if (!isMounted) return;
                const hydratedById = {};
                results.forEach((r, idx) => {
                  if (r.status === 'fulfilled' && r.value?.transcriptText) {
                    hydratedById[lessonsWithVideos[idx].l.id] = r.value;
                  }
                });
                if (Object.keys(hydratedById).length > 0) {
                  setSections((prev) =>
                    prev.map((sec) => ({
                      ...sec,
                      lessons: (sec.lessons || []).map((les) => {
                        const hit = hydratedById[les.id];
                        return hit
                          ? {
                              ...les,
                              aiTranscript: hit.transcriptText,
                              aiTranscriptFile: hit.transcriptFileName || les.aiTranscriptFile || ''
                            }
                          : les;
                      })
                    }))
                  );
                }
              }
            );
          }
        }
      })
      .catch((err) => {
        console.warn('Could not load full course for editing:', err.message);
        setErrorMessage('კურსის დეტალების ჩატვირთვა ვერ მოხერხდა: ' + err.message);
      })
      .finally(() => {
        if (isMounted) setLoadingCourse(false);
      });

    return () => {
      isMounted = false;
    };
  }, [targetCourseId]);

  return { categories, loadingCourse };
}
