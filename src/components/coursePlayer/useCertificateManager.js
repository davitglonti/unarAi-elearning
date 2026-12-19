import { useState, useEffect } from 'react';
import { api, getCertificateDownloadUrl } from '../../services/api';

export function useCertificateManager({
  activeCourse,
  courseContent,
  isCourseFullyCompleted,
}) {
  const [showCompletionCelebration, setShowCompletionCelebration] = useState(false);
  const [earnedCertificate, setEarnedCertificate] = useState(null);
  const [isLoadingCertificate, setIsLoadingCertificate] = useState(false);
  const [copiedCertLink, setCopiedCertLink] = useState(false);

  // Fetch or issue certificate for this course
  const loadEarnedCertificate = async () => {
    const courseId = activeCourse?.courseId || activeCourse?.id || courseContent?.id;
    if (!courseId) return null;

    setIsLoadingCertificate(true);
    try {
      const cert = await api.certificates.getByCourse(courseId);
      if (cert) {
        setEarnedCertificate(cert);
        return cert;
      }
    } catch {
      try {
        const claimed = await api.certificates.claim(courseId);
        if (claimed) {
          setEarnedCertificate(claimed);
          return claimed;
        }
      } catch (err) {
        console.warn('Could not claim certificate from server:', err?.message);
      }
    } finally {
      setIsLoadingCertificate(false);
    }

    return null;
  };

  // Auto-fetch certificate once 100% completed
  useEffect(() => {
    if (isCourseFullyCompleted && !earnedCertificate) {
      loadEarnedCertificate();
    }
  }, [isCourseFullyCompleted]);

  // Global listener from other pages (e.g. Student Dashboard)
  useEffect(() => {
    const handleOpenCertEvent = () => {
      loadEarnedCertificate();
      setShowCompletionCelebration(true);
    };
    window.addEventListener('unar-open-certificate', handleOpenCertEvent);
    return () => window.removeEventListener('unar-open-certificate', handleOpenCertEvent);
  }, [courseContent, activeCourse]);

  const handleDownloadPdf = () => {
    if (earnedCertificate?.certificateNumber) {
      window.open(getCertificateDownloadUrl(earnedCertificate.certificateNumber), '_blank');
    } else {
      window.print();
    }
  };

  const handleCopyCertLink = () => {
    const num = earnedCertificate?.certificateNumber || earnedCertificate?.verificationHash || 'UNARAI-2026-ARCH';
    const url = `${window.location.origin}/certificates/${num}`;
    navigator.clipboard.writeText(url);
    setCopiedCertLink(true);
    setTimeout(() => setCopiedCertLink(false), 3000);
  };

  return {
    showCompletionCelebration,
    setShowCompletionCelebration,
    earnedCertificate,
    isLoadingCertificate,
    copiedCertLink,
    loadEarnedCertificate,
    handleDownloadPdf,
    handleCopyCertLink,
  };
}
