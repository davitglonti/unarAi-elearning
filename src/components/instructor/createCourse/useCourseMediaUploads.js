import { useState, useRef, useEffect, useCallback } from 'react';
import * as tus from 'tus-js-client';
import { api } from '../../../services/api';
import { notify } from '../../common/dialogService';
import { computeFastFileFingerprint } from '../../../utils/fileFingerprint';

function uploadToBunnyTus(file, tusSession, onProgress) {
  return new Promise((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint: tusSession.tusEndpoint || 'https://video.bunnycdn.com/tusupload',
      retryDelays: [0, 2000, 5000, 10000, 20000],
      chunkSize: 5 * 1024 * 1024, // 5 MB resumable chunks
      headers: {
        AuthorizationSignature: tusSession.authorizationSignature,
        AuthorizationExpire: String(tusSession.expirationTime),
        VideoId: tusSession.videoId,
        LibraryId: String(tusSession.libraryId),
      },
      metadata: {
        filetype: file.type || 'video/mp4',
        title: file.name || 'lecture.mp4',
      },
      onError: (err) => reject(err),
      onProgress: (bytesUploaded, bytesTotal) => {
        if (bytesTotal > 0 && onProgress) {
          onProgress(Math.min(100, Math.round((bytesUploaded / bytesTotal) * 100)));
        }
      },
      onSuccess: () => resolve(),
    });

    upload.findPreviousUploads().then((previousUploads) => {
      if (previousUploads.length > 0) {
        upload.resumeFromPreviousUpload(previousUploads[0]);
      }
      upload.start();
    }).catch(() => {
      upload.start();
    });
  });
}

function readLocalVideoDurationMinutes(file) {
  return new Promise((resolve) => {
    try {
      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      const timeout = setTimeout(() => {
        try { window.URL.revokeObjectURL(tempVideo.src); } catch {}
        resolve(0);
      }, 2500);
      tempVideo.onloadedmetadata = () => {
        clearTimeout(timeout);
        try { window.URL.revokeObjectURL(tempVideo.src); } catch {}
        if (tempVideo.duration && !isNaN(tempVideo.duration)) {
          resolve(Math.max(1, Math.round(tempVideo.duration / 60)));
        } else {
          resolve(0);
        }
      };
      tempVideo.onerror = () => {
        clearTimeout(timeout);
        resolve(0);
      };
      tempVideo.src = URL.createObjectURL(file);
    } catch {
      resolve(0);
    }
  });
}

export function useCourseMediaUploads({
  sections,
  setSections,
  handleLessonChange,
  setThumbnailUrl,
  setSuccessMessage,
  autoAiQuizEnabled = true,
  onMediaCompleted,
}) {
  const [uploadingArtwork, setUploadingArtwork] = useState(false);
  const [uploadingProgressMap, setUploadingProgressMap] = useState({});
  const [analyzingAiMap, setAnalyzingAiMap] = useState({});
  const [uploadNotices, setUploadNotices] = useState({});

  // Legacy single key compatibility
  const [uploadingKey, setUploadingKey] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadNotice, setUploadNotice] = useState(null);

  const activePollsRef = useRef(new Set());
  const checkedDraftAssetsRef = useRef(new Set());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const activePolls = activePollsRef.current;
    return () => {
      mountedRef.current = false;
      activePolls.clear();
    };
  }, []);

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

  const applyAiAnalysisToLesson = useCallback(
    (sIdx, lIdx, aiRes, assetMeta = null) => {
      const itemKey = `${sIdx}-${lIdx}`;
      if (!setSections) return;

      const autoTitle = (aiRes?.suggestedTitle || assetMeta?.suggestedTitle || '').trim();
      const autoDesc = (
        aiRes?.suggestedDescription ||
        assetMeta?.suggestedDescription ||
        aiRes?.summary ||
        ''
      ).trim();
      const genQuiz = aiRes?.generatedQuiz;

      setSections((prev) =>
        prev.map((sec, si) => {
          if (si !== sIdx) return sec;
          return {
            ...sec,
            lessons: (sec.lessons || []).map((les, li) => {
              if (li !== lIdx) return les;
              const nextTitle = les.title && les.title.trim() ? les.title : autoTitle;
              const nextDesc = les.contentText && les.contentText.trim() ? les.contentText : autoDesc;
              const nextDuration =
                les.durationMinutes > 0
                  ? les.durationMinutes
                  : Number(assetMeta?.durationMinutes || 0);

              let nextQuiz = les.quiz;
              const hasExistingQuestions =
                Array.isArray(les.quiz?.questions) && les.quiz.questions.length > 0;
              if (
                !hasExistingQuestions &&
                genQuiz?.questions?.length > 0 &&
                les.lessonType !== 'Quiz'
              ) {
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
                videoUrl: assetMeta?.videoUrl || les.videoUrl,
                mediaAssetId: assetMeta?.id || les.mediaAssetId,
                durationMinutes: nextDuration,
                aiTranscript: aiRes?.transcriptText || les.aiTranscript || '',
                aiTranscriptFile: aiRes?.transcriptFileName || les.aiTranscriptFile || '',
                title: nextTitle,
                contentText: nextDesc,
                quiz: nextQuiz,
              };
            }),
          };
        })
      );

      const bankCount = genQuiz?.questions?.length || 0;
      const doneNotice = {
        key: itemKey,
        isSuccess: true,
        status: 'success',
        message:
          bankCount > 0
            ? `✓ AI ანალიზი მზადაა — სათაური, აღწერა და ${bankCount}-კითხვიანი ტესტის ბანკი შეივსო!`
            : `✓ AI ანალიზი მზადაა — სათაური, აღწერა და ტრანსკრიპტი შენახულია!`,
      };
      setUploadNotices((prev) => ({ ...prev, [itemKey]: doneNotice }));
      setUploadNotice(doneNotice);
      onMediaCompleted?.();
    },
    [setSections, onMediaCompleted]
  );

  const pollBackgroundMediaAsset = useCallback(
    async (sIdx, lIdx, assetId) => {
      const itemKey = `${sIdx}-${lIdx}`;
      const pollKey = `${itemKey}:${assetId}`;
      if (activePollsRef.current.has(pollKey)) return;
      activePollsRef.current.add(pollKey);

      setAnalyzingAiMap((prev) => ({ ...prev, [itemKey]: true }));
      const analyzingNotice = {
        key: itemKey,
        isSuccess: true,
        status: 'analyzing',
        message:
          '✓ ვიდეო შენახულია სერვერზე — 🤖 AI ფონურად აანალიზებს (ტაბიც რომ დახუროთ, შედეგი არ დაიკარგება)...',
      };
      setUploadNotices((prev) => ({ ...prev, [itemKey]: analyzingNotice }));
      setUploadNotice(analyzingNotice);

      try {
        for (let attempt = 0; attempt < 90; attempt += 1) {
          if (!mountedRef.current || !activePollsRef.current.has(pollKey)) return;
          await new Promise((r) => setTimeout(r, attempt === 0 ? 2000 : 3000));
          if (!mountedRef.current || !activePollsRef.current.has(pollKey)) return;

          const asset = await api.instructor.getMediaAssetById(assetId).catch(() => null);
          if (!asset) continue;

          if (asset.analysisStatus === 'Ready') {
            applyAiAnalysisToLesson(sIdx, lIdx, asset.analysis || {}, asset);
            return;
          }

          if (asset.analysisStatus === 'Failed') {
            const warnNotice = {
              key: itemKey,
              isSuccess: true,
              status: 'warning',
              message: `✓ ვიდეო შენახულია, მაგრამ AI ანალიზი ვერ დასრულდა (${asset.errorMessage || 'სცადეთ თავიდან'}).`,
            };
            setUploadNotices((prev) => ({ ...prev, [itemKey]: warnNotice }));
            setUploadNotice(warnNotice);
            return;
          }
        }
      } finally {
        activePollsRef.current.delete(pollKey);
        if (mountedRef.current) {
          setAnalyzingAiMap((prev) => {
            const copy = { ...prev };
            delete copy[itemKey];
            return copy;
          });
        }
      }
    },
    [applyAiAnalysisToLesson]
  );

  // Resume polling automatically if a restored draft has lessons with pending mediaAssetId
  // Track each (lessonKey, mediaAssetId) in checkedDraftAssetsRef so typing in fields
  // never triggers repeated HTTP calls or an infinite loop when transcriptText is empty.
  useEffect(() => {
    (sections || []).forEach((sec, sIdx) => {
      (sec.lessons || []).forEach((les, lIdx) => {
        if (les.mediaAssetId && !les.aiTranscript && les.videoUrl) {
          const checkKey = `${les.id || `${sIdx}-${lIdx}`}:${les.mediaAssetId}`;
          const pollKey = `${sIdx}-${lIdx}:${les.mediaAssetId}`;
          if (!checkedDraftAssetsRef.current.has(checkKey) && !activePollsRef.current.has(pollKey)) {
            checkedDraftAssetsRef.current.add(checkKey);
            api.instructor
              .getMediaAssetById(les.mediaAssetId)
              .then((asset) => {
                if (!mountedRef.current || !asset) return;
                if (asset.analysisStatus === 'Ready') {
                  applyAiAnalysisToLesson(sIdx, lIdx, asset.analysis || {}, asset);
                } else if (asset.analysisStatus === 'Queued' || asset.analysisStatus === 'Analyzing') {
                  pollBackgroundMediaAsset(sIdx, lIdx, asset.id);
                }
              })
              .catch(() => {
                // Keep marked as checked to avoid error storm on every keystroke
              });
          }
        }
      });
    });
  }, [sections, applyAiAnalysisToLesson, pollBackgroundMediaAsset]);

  const handleAttachMediaAsset = useCallback(
    (sIdx, lIdx, asset) => {
      if (!asset?.videoUrl) return;
      const itemKey = `${sIdx}-${lIdx}`;
      handleLessonChange(sIdx, lIdx, 'videoUrl', asset.videoUrl);
      handleLessonChange(sIdx, lIdx, 'mediaAssetId', asset.id);
      if (asset.durationMinutes > 0) {
        handleLessonChange(sIdx, lIdx, 'durationMinutes', asset.durationMinutes);
      }

      if (asset.analysisStatus === 'Ready') {
        applyAiAnalysisToLesson(sIdx, lIdx, asset.analysis || {}, asset);
      } else if (asset.analysisStatus === 'Queued' || asset.analysisStatus === 'Analyzing') {
        pollBackgroundMediaAsset(sIdx, lIdx, asset.id);
      } else {
        const notice = {
          key: itemKey,
          isSuccess: true,
          status: 'success',
          message: '✓ ვიდეო მიბმულია ბიბლიოთეკიდან (0 დამატებითი ატვირთვა).',
        };
        setUploadNotices((prev) => ({ ...prev, [itemKey]: notice }));
        setUploadNotice(notice);
      }
    },
    [handleLessonChange, applyAiAnalysisToLesson, pollBackgroundMediaAsset]
  );

  const handleRetryAiAnalysis = async (sIdx, lIdx) => {
    const targetLes = sections?.[sIdx]?.lessons?.[lIdx];
    if (!targetLes?.videoUrl) return;
    if (targetLes.mediaAssetId) {
      try {
        await api.instructor.retryMediaAnalysis(targetLes.mediaAssetId, autoAiQuizEnabled);
        await pollBackgroundMediaAsset(sIdx, lIdx, targetLes.mediaAssetId);
        return;
      } catch (err) {
        notify(err.message || 'AI ანალიზის თავიდან გაშვება ვერ მოხერხდა.', 'error');
        return;
      }
    }

    // Fallback for legacy lessons without mediaAssetId
    try {
      const registered = await api.instructor.registerUploadedMedia({
        fileHash: `legacy-${targetLes.videoUrl}`,
        originalFileName: targetLes.title || 'lesson.mp4',
        fileSizeBytes: 0,
        durationMinutes: targetLes.durationMinutes || 10,
        videoUrl: targetLes.videoUrl,
        generateAiQuiz: autoAiQuizEnabled,
      });
      handleLessonChange(sIdx, lIdx, 'mediaAssetId', registered.id);
      await pollBackgroundMediaAsset(sIdx, lIdx, registered.id);
    } catch (err) {
      notify(err.message || 'AI ანალიზის გაშვება ვერ მოხერხდა.', 'error');
    }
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

    handleLessonChange(sIdx, lIdx, 'aiTranscript', '');
    handleLessonChange(sIdx, lIdx, 'aiTranscriptFile', '');

    try {
      // 1. Fast 0.1s fingerprint + local video duration in parallel
      const [fileHash, detectedMinutes] = await Promise.all([
        computeFastFileFingerprint(file),
        readLocalVideoDurationMinutes(file),
      ]);

      if (detectedMinutes > 0) {
        handleLessonChange(sIdx, lIdx, 'durationMinutes', detectedMinutes);
      }

      // 2. Init TUS session (and check instant hash deduplication on backend!)
      const initRes = await api.instructor.initTusUpload({
        fileHash,
        originalFileName: file.name,
        fileSizeBytes: file.size || 0,
        durationMinutes: detectedMinutes || 10,
        generateAiQuiz: autoAiQuizEnabled,
      });

      if (initRes.deduplicated && initRes.asset) {
        setUploadingProgressMap((prev) => {
          const copy = { ...prev };
          delete copy[itemKey];
          return copy;
        });
        setUploadingKey(null);
        handleAttachMediaAsset(sIdx, lIdx, initRes.asset);
        notify('ეს ვიდეო უკვე ატვირთულია — მყისიერად მიება (0 AI ტოკენი)!', 'success');
        return;
      }

      const assetId = initRes.asset.id;
      let finalUrl = initRes.asset.videoUrl || '';

      // 3. Direct Bunny Stream TUS Resumable Upload (or resilient fallback to server upload)
      if (initRes.tus?.isBunnyConfigured) {
        await uploadToBunnyTus(file, initRes.tus, (percent) => {
          setUploadingProgressMap((prev) => ({ ...prev, [itemKey]: percent }));
          setUploadProgress(percent);
        });
        finalUrl = initRes.tus.embedUrl || finalUrl;
      } else {
        const res = await api.instructor.uploadVideo(
          file,
          lessonTitle || `Lecture ${sIdx + 1}.${lIdx + 1}`,
          (percent) => {
            setUploadingProgressMap((prev) => ({ ...prev, [itemKey]: percent }));
            setUploadProgress(percent);
          }
        );
        finalUrl = res.embedUrl || res.directPlayUrl || res.hlsUrl;
      }

      setUploadingProgressMap((prev) => {
        const copy = { ...prev };
        delete copy[itemKey];
        return copy;
      });
      setUploadingKey(null);

      if (finalUrl) {
        handleLessonChange(sIdx, lIdx, 'videoUrl', finalUrl);
        handleLessonChange(sIdx, lIdx, 'mediaAssetId', assetId);
      }

      // 4. Mark upload complete -> backend queues background Channel<Guid> AI analysis immediately!
      const completedAsset = await api.instructor.completeMediaUpload(assetId, {
        videoUrl: finalUrl,
        durationMinutes: detectedMinutes || 10,
        generateAiQuiz: autoAiQuizEnabled,
      });

      onMediaCompleted?.();

      if (completedAsset.analysisStatus === 'Ready') {
        applyAiAnalysisToLesson(sIdx, lIdx, completedAsset.analysis || {}, completedAsset);
      } else {
        pollBackgroundMediaAsset(sIdx, lIdx, assetId);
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
        message: 'ატვირთვა ვერ მოხერხდა: ' + (err.message || 'ქსელის შეცდომა'),
      };
      setUploadNotices((prev) => ({ ...prev, [itemKey]: errNotice }));
      setUploadNotice(errNotice);
    }
  };

  const hasActiveUploads = Object.keys(uploadingProgressMap).length > 0;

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
    handleRetryAiAnalysis,
    handleAttachMediaAsset,
    hasActiveUploads,
  };
}
