import { useState } from 'react';
import { api } from '../../../services/api';
import { detectResourceFileType, formatFileSize } from './courseBuilderUtils';
import { notify } from '../../common/dialogService';

export function useCurriculumSections({ sections, setSections, clearValidationError }) {
  // Section Management
  const handleAddSection = () => {
    setSections((prev) => {
      const newSecNum = prev.length + 1;
      return [
        ...prev,
        {
          id: `sec-${Date.now()}`,
          title: '',
          orderIndex: newSecNum,
          lessons: [
            {
              id: `les-${Date.now()}`,
              title: '',
              videoUrl: '',
              durationMinutes: 0,
              contentText: '',
              isFreePreview: false,
              lessonType: 'Video',
              orderIndex: 1,
              resources: [],
              quiz: null
            }
          ]
        }
      ];
    });
  };

  const handleRemoveSection = (secIndex) => {
    if (sections && sections.length <= 1) {
      notify('კურსი უნდა შეიცავდეს მინიმუმ ერთ მოდულს.', 'warning');
      return;
    }
    setSections((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, idx) => idx !== secIndex);
    });
  };

  const handleSectionTitleChange = (secIndex, val) => {
    clearValidationError(`section-${secIndex}-title`);
    setSections((prev) => prev.map((s, idx) => (idx === secIndex ? { ...s, title: val } : s)));
  };

  const handleMoveSection = (secIndex, delta) => {
    setSections((prev) => {
      const target = secIndex + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(secIndex, 1);
      copy.splice(target, 0, moved);
      return copy.map((s, idx) => ({ ...s, orderIndex: idx + 1 }));
    });
  };

  const handleMoveLesson = (secIndex, lesIndex, delta) => {
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== secIndex) return sec;
        const target = lesIndex + delta;
        if (target < 0 || target >= sec.lessons.length) return sec;
        const copy = [...sec.lessons];
        const [moved] = copy.splice(lesIndex, 1);
        copy.splice(target, 0, moved);
        return {
          ...sec,
          lessons: copy.map((l, idx) => ({ ...l, orderIndex: idx + 1 }))
        };
      })
    );
  };

  // Lesson Management within Section
  const handleAddLesson = (secIndex) => {
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== secIndex) return sec;
        const newLesNum = (sec.lessons?.length || 0) + 1;
        return {
          ...sec,
          lessons: [
            ...(sec.lessons || []),
            {
              id: `les-${Date.now()}`,
              title: '',
              videoUrl: '',
              durationMinutes: 0,
              contentText: '',
              isFreePreview: false,
              lessonType: 'Video',
              orderIndex: newLesNum,
              resources: [],
              quiz: null
            }
          ]
        };
      })
    );
  };

  const handleAddFinalExam = (secIndex) => {
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== secIndex) return sec;
        const newLesNum = (sec.lessons?.length || 0) + 1;
        return {
          ...sec,
          lessons: [
            ...(sec.lessons || []),
            {
              id: `les-${Date.now()}`,
              title: '',
              videoUrl: '',
              durationMinutes: 0,
              contentText: '',
              isFreePreview: false,
              lessonType: 'Quiz',
              orderIndex: newLesNum,
              resources: [],
              quiz: {
                title: '',
                description: '',
                passingScorePercentage: 70,
                questions: [
                  {
                    id: `q-${Date.now()}-1`,
                    questionText: 'რა არის ამ მოდულის ძირითადი საკვანძო პრინციპი?',
                    explanation: 'სწორი პასუხი წარმოადგენს მოდულის მთავარ არქიტექტურულ პრინციპს.',
                    options: [
                      {
                        id: `opt-${Date.now()}-1`,
                        optionText: 'მთავარი არქიტექტურული პრინციპი და სტანდარტი',
                        isCorrect: true
                      },
                      { id: `opt-${Date.now()}-2`, optionText: 'არასწორი ვარიანტი A', isCorrect: false },
                      { id: `opt-${Date.now()}-3`, optionText: 'არასწორი ვარიანტი B', isCorrect: false },
                      { id: `opt-${Date.now()}-4`, optionText: 'არასწორი ვარიანტი C', isCorrect: false }
                    ]
                  }
                ]
              }
            }
          ]
        };
      })
    );
  };

  const handleRemoveLesson = (secIndex, lesIndex) => {
    const currentLessons = sections?.[secIndex]?.lessons;
    if (currentLessons && currentLessons.length <= 1) {
      notify('მოდული უნდა შეიცავდეს მინიმუმ ერთ ლექციას.', 'warning');
      return;
    }
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== secIndex) return sec;
        if (sec.lessons.length <= 1) return sec;
        return {
          ...sec,
          lessons: sec.lessons.filter((_, lI) => lI !== lesIndex)
        };
      })
    );
  };

  const handleLessonChange = (secIndex, lesIndex, field, value) => {
    if (field === 'title') clearValidationError(`lesson-${secIndex}-${lesIndex}-title`);
    if (field === 'contentText') clearValidationError(`lesson-${secIndex}-${lesIndex}-content`);
    if (field === 'videoUrl' && value) clearValidationError(`lesson-${secIndex}-${lesIndex}-video`);
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== secIndex) return sec;
        return {
          ...sec,
          lessons: sec.lessons.map((les, lI) => {
            if (lI !== lesIndex) return les;
            return {
              ...les,
              [field]: value
            };
          })
        };
      })
    );
  };

  // Downloadable Materials / Lesson Resources Upload State & Handlers
  const [uploadingResourceKey, setUploadingResourceKey] = useState(null);

  const handleResourceUpload = async (sIdx, lIdx, file) => {
    if (!file) return;
    const itemKey = `${sIdx}-${lIdx}`;
    setUploadingResourceKey(itemKey);

    try {
      const res = await api.instructor.uploadMedia(file, false);
      const fullUrl = res.url?.startsWith('/') ? res.url : res.url || '';
      const sizeStr = formatFileSize(file.size);
      const fType = detectResourceFileType(file.name);

      const newResource = {
        id: `res-${Date.now()}`,
        name: file.name,
        fileUrl: fullUrl,
        size: sizeStr,
        type: fType,
        desc: `ლექციის დანართი (${sizeStr})`
      };

      setSections((prev) =>
        prev.map((sec, sI) => {
          if (sI !== sIdx) return sec;
          return {
            ...sec,
            lessons: sec.lessons.map((les, lI) => {
              if (lI !== lIdx) return les;
              return {
                ...les,
                resources: [...(les.resources || []), newResource]
              };
            })
          };
        })
      );
    } catch (err) {
      console.error('Resource upload failed:', err);
      notify('ფაილის ატვირთვა ვერ მოხერხდა: ' + (err.message || 'ქსელის შეცდომა'), 'error');
    } finally {
      setUploadingResourceKey(null);
    }
  };

  const handleRemoveResource = (sIdx, lIdx, rIdx) => {
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== sIdx) return sec;
        return {
          ...sec,
          lessons: sec.lessons.map((les, lI) => {
            if (lI !== lIdx) return les;
            return {
              ...les,
              resources: (les.resources || []).filter((_, idx) => idx !== rIdx)
            };
          })
        };
      })
    );
  };

  return {
    handleAddSection,
    handleRemoveSection,
    handleSectionTitleChange,
    handleMoveSection,
    handleMoveLesson,
    handleAddLesson,
    handleAddFinalExam,
    handleRemoveLesson,
    handleLessonChange,
    uploadingResourceKey,
    handleResourceUpload,
    handleRemoveResource
  };
}
