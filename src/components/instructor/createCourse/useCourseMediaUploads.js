import { useState } from 'react';
import { api } from '../../../services/api';
import { notify } from '../../common/dialogService';

export function useCourseMediaUploads({
  sections,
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

      const doneNotice = {
        key: itemKey,
        isSuccess: true,
        status: 'success',
        message: aiRes?.transcriptFileName
          ? `✓ ვიდეო აიტვირთა, სრული ტექსტი ამოიღო (${aiRes.transcriptFileName}) და AI ანალიზი მზადაა!`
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
