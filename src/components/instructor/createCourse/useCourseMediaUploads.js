import { useState } from 'react';
import { api } from '../../../services/api';
import { notify } from '../../common/dialogService';

export function useCourseMediaUploads({
  sections,
  setSections,
  handleLessonChange,
  setThumbnailUrl,
  setSuccessMessage
}) {
  // Custom Course Artwork Upload State & Handler
  const [uploadingArtwork, setUploadingArtwork] = useState(false);

  const handleArtworkUpload = async (file) => {
    if (!file) return;
    setUploadingArtwork(true);
    try {
      const res = await api.instructor.uploadMedia(file, true);
      const savedUrl = res.url?.startsWith('/') ? res.url : `/${res.url}`;
      setThumbnailUrl(res.url ? savedUrl : res.url);
      setSuccessMessage('✓ კურსის გარეკანის სურათი წარმატებით აიტვირთა!');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      console.error('Artwork upload error:', err);
      notify('სურათის ატვირთვა ვერ მოხერხდა: ' + (err.message || 'ქსელის შეცდომა'), 'error');
    } finally {
      setUploadingArtwork(false);
    }
  };

  // Direct Video Upload to Bunny Stream CDN with Live Progress (multi-item safe)
  const [uploadingProgressMap, setUploadingProgressMap] = useState({});
  const [analyzingAiMap, setAnalyzingAiMap] = useState({});
  const [uploadNotices, setUploadNotices] = useState({});

  // Legacy single key compatibility
  const [uploadingKey, setUploadingKey] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadNotice, setUploadNotice] = useState(null);

  const runLessonAiAnalysis = async (sIdx, lIdx, targetLes, finalUrl, displayFileName = '') => {
    const itemKey = `${sIdx}-${lIdx}`;
    const lessonGuid =
      targetLes?.id && !String(targetLes.id).startsWith('les-') ? targetLes.id : null;
    const resolvedTitle = (targetLes?.title || '').trim() || `Lecture ${sIdx + 1}.${lIdx + 1}`;
    const durationMins = parseInt(targetLes?.durationMinutes, 10) || 10;

    setAnalyzingAiMap((prev) => ({ ...prev, [itemKey]: true }));
    const analyzingNotice = {
      key: itemKey,
      isSuccess: true,
      status: 'analyzing',
      message: displayFileName
        ? `✓ ვიდეო შენახულია (${displayFileName}) — 🤖 მიმდინარეობს ტექსტის ამოღება, კადრების ანალიზი და პრაქტიკული მასალების მომზადება...`
        : `🤖 მიმდინარეობს ვიდეოდან ტექსტის ამოღება და AI ანალიზი (შეიძლება 30-90 წამი დასჭირდეს)...`
    };
    setUploadNotices((prev) => ({ ...prev, [itemKey]: analyzingNotice }));
    setUploadNotice(analyzingNotice);

    try {
      const aiRes = lessonGuid
        ? await api.ai.analyzeLessonVideo(lessonGuid, true, null, {
            videoUrl: finalUrl,
            lessonTitle: resolvedTitle,
            durationMinutes: durationMins
          })
        : await api.ai.analyzeVideoUrl(finalUrl, resolvedTitle, durationMins);

      if (aiRes?.transcriptText) {
        handleLessonChange(sIdx, lIdx, 'aiTranscript', aiRes.transcriptText);
        if (aiRes.transcriptFileName) {
          handleLessonChange(sIdx, lIdx, 'aiTranscriptFile', aiRes.transcriptFileName);
        }
      }

      // Auto-populate title, description, and rich question bank ONLY if instructor left them empty
      if (setSections && aiRes) {
        const autoTitle = (aiRes.suggestedTitle || '').trim();
        const autoDesc = (aiRes.suggestedDescription || aiRes.summary || '').trim();
        const genQuiz = aiRes.generatedQuiz;

        setSections((prev) =>
          prev.map((sec, si) => {
            if (si !== sIdx) return sec;
            return {
              ...sec,
              lessons: (sec.lessons || []).map((les, li) => {
                if (li !== lIdx) return les;
                const nextTitle = les.title && les.title.trim() ? les.title : autoTitle;
                const nextDesc = les.contentText && les.contentText.trim() ? les.contentText : autoDesc;

                let nextQuiz = les.quiz;
                const hasExistingQuestions = Array.isArray(les.quiz?.questions) && les.quiz.questions.length > 0;
                if (!hasExistingQuestions && genQuiz?.questions?.length > 0 && les.lessonType !== 'Quiz') {
                  nextQuiz = {
                    title: genQuiz.title || (nextTitle ? `ტესტი: ${nextTitle}` : 'ლექციის ტესტი'),
                    description:
                      genQuiz.description ||
                      'AI-ის მიერ გენერირებული კითხვების ბანკი (თითო მცდელობაზე სტუდენტს შემთხვევითად 5-15 კითხვა ეძლევა).',
                    passingScorePercentage: genQuiz.passingScorePercentage || 70,
                    questions: genQuiz.questions.map((q, qIdx) => ({
                      id: `q-ai-${Date.now()}-${qIdx}`,
                      questionText: q.questionText || '',
                      explanation: q.explanation || '',
                      options: (q.options || []).map((optText, oIdx) => ({
                        id: `opt-ai-${Date.now()}-${qIdx}-${oIdx}`,
                        optionText: optText,
                        isCorrect: oIdx === (q.correctIndex ?? 0),
                      })),
                    })),
                  };
                }

                return {
                  ...les,
                  title: nextTitle,
                  contentText: nextDesc,
                  quiz: nextQuiz,
                };
              }),
            };
          })
        );
      }

      const bankCount = aiRes?.generatedQuiz?.questions?.length || 0;
      const doneNotice = {
        key: itemKey,
        isSuccess: true,
        status: 'success',
        message: bankCount > 0
          ? `✓ AI ანალიზი დასრულდა — სათაური, აღწერა და ${bankCount}-კითხვიანი ტესტის ბანკი ავტომატურად შეივსო!`
          : `✓ ვიდეო აიტვირთა, სრული ტექსტი ამოიღო და AI ანალიზი მზადაა!`
      };
      setUploadNotices((prev) => ({ ...prev, [itemKey]: doneNotice }));
      setUploadNotice(doneNotice);
    } catch (aiErr) {
      console.warn('Auto post-upload AI extraction note:', aiErr?.message || aiErr);
      const warnNotice = {
        key: itemKey,
        isSuccess: true,
        status: 'warning',
        message: `✓ ვიდეო ატვირთულია, მაგრამ AI ანალიზი ვერ დასრულდა (${aiErr?.message || 'დრო ამოიწურა'}) — შეგიძლიათ თავიდან გაუშვათ.`
      };
      setUploadNotices((prev) => ({ ...prev, [itemKey]: warnNotice }));
      setUploadNotice(warnNotice);
    } finally {
      setAnalyzingAiMap((prev) => {
        const copy = { ...prev };
        delete copy[itemKey];
        return copy;
      });
    }
  };

  const handleRetryAiAnalysis = async (sIdx, lIdx) => {
    const targetLes = sections?.[sIdx]?.lessons?.[lIdx];
    if (!targetLes?.videoUrl) return;
    await runLessonAiAnalysis(
      sIdx,
      lIdx,
      targetLes,
      targetLes.videoUrl,
      targetLes.videoUrl.split('/').pop() || ''
    );
  };

  const handleVideoUpload = async (sIdx, lIdx, file, lessonTitle) => {
    if (!file) return;
    const itemKey = `${sIdx}-${lIdx}`;
    setUploadingProgressMap((prev) => ({ ...prev, [itemKey]: 0 }));
    setUploadingKey(itemKey);
    setUploadProgress(0);
    setUploadNotices((prev) => {
      const copy = { ...prev };
      delete copy[itemKey];
      return copy;
    });
    setUploadNotice(null);

    // Clear previous transcript while replacing video
    handleLessonChange(sIdx, lIdx, 'aiTranscript', '');
    handleLessonChange(sIdx, lIdx, 'aiTranscriptFile', '');

    // Try extracting duration from local file metadata asynchronously
    let detectedMinutes = 0;
    try {
      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      tempVideo.onloadedmetadata = () => {
        window.URL.revokeObjectURL(tempVideo.src);
        if (tempVideo.duration && !isNaN(tempVideo.duration)) {
          const mins = Math.max(1, Math.round(tempVideo.duration / 60));
          detectedMinutes = mins;
          handleLessonChange(sIdx, lIdx, 'durationMinutes', mins);
        }
      };
      tempVideo.src = URL.createObjectURL(file);
    } catch (e) {
      console.warn('Could not read video duration metadata:', e);
    }

    try {
      const res = await api.instructor.uploadVideo(
        file,
        lessonTitle || `Lecture ${sIdx + 1}.${lIdx + 1}`,
        (percent) => {
          setUploadingProgressMap((prev) => ({ ...prev, [itemKey]: percent }));
          setUploadProgress(percent);
        }
      );

      // Clear HTTP upload spinner immediately once file transfer completes at 100%
      setUploadingProgressMap((prev) => {
        const copy = { ...prev };
        delete copy[itemKey];
        return copy;
      });
      setUploadingKey(null);

      const finalUrl = res.embedUrl || res.directPlayUrl || res.hlsUrl;
      if (finalUrl) {
        handleLessonChange(sIdx, lIdx, 'videoUrl', finalUrl);
      }

      if (finalUrl) {
        const currentLes = sections?.[sIdx]?.lessons?.[lIdx] || {};
        const lessonSnapshot = {
          ...currentLes,
          title: lessonTitle || currentLes.title,
          durationMinutes: detectedMinutes || currentLes.durationMinutes || 10
        };
        await runLessonAiAnalysis(
          sIdx,
          lIdx,
          lessonSnapshot,
          finalUrl,
          res.isBunnyStream ? 'Bunny CDN' : res.fileName || ''
        );
      } else {
        const uploadedNotice = {
          key: itemKey,
          isSuccess: true,
          status: 'success',
          message: `✓ ვიდეო შენახულია (${res.fileName})`
        };
        setUploadNotices((prev) => ({ ...prev, [itemKey]: uploadedNotice }));
        setUploadNotice(uploadedNotice);
      }
    } catch (err) {
      console.error('Video upload error:', err);
      setUploadingProgressMap((prev) => {
        const copy = { ...prev };
        delete copy[itemKey];
        return copy;
      });
      setUploadingKey(null);
      const errNotice = {
        key: itemKey,
        isSuccess: false,
        status: 'error',
        message: 'ატვირთვა ვერ მოხერხდა: ' + (err.message || 'ქსელის შეცდომა')
      };
      setUploadNotices((prev) => ({ ...prev, [itemKey]: errNotice }));
      setUploadNotice(errNotice);
    }
  };

  return {
    uploadingArtwork,
    handleArtworkUpload,
    uploadingProgressMap,
    analyzingAiMap,
    uploadNotices,
    setUploadNotices,
    uploadingKey,
    uploadProgress,
    uploadNotice,
    setUploadNotice,
    handleVideoUpload,
    handleRetryAiAnalysis
  };
}
