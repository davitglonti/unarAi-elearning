import React, { useEffect, useState, useCallback } from 'react';
import {
  Video,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Sparkles,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';
import { api } from '../../services/api';
import { BaseModal, LoadingState, EmptyState } from '../common/ui';

export function MediaLibraryModal({ isOpen, onClose, onSelectAsset }) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.instructor.getMyMediaAssets(60);
      setAssets(Array.isArray(data) ? data : []);
    } catch {
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadAssets();
    }
  }, [isOpen, loadAssets]);

  if (!isOpen) return null;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      icon={FolderOpen}
      title="ჩემი ატვირთული ვიდეოები"
      subtitle="მიაბით უკვე ატვირთული ვიდეო 1 კლიკით — ხელახალი ატვირთვისა და AI ტოკენების დახარჯვის გარეშე."
      maxWidth="max-w-2xl"
      bodyClassName="p-5 overflow-y-auto flex-1 space-y-2.5"
      headerActions={
        <button
          type="button"
          onClick={loadAssets}
          className="p-2 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#464555] hover:text-[#7C3AED] transition-colors cursor-pointer"
          title="განახლება"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      }
    >
      {loading ? (
        <LoadingState compact label="ვიდეოების ბიბლიოთეკა იტვირთება..." />
      ) : assets.length === 0 ? (
        <EmptyState
          icon={Video}
          title="ატვირთული ვიდეოები ჯერ არ არის"
          description="ატვირთული ლექციები ავტომატურად შეინახება აქ, რათა გაწყვეტის შემთხვევაშიც არ დაიკარგოს."
          className="border-0 py-8"
        />
      ) : (
            assets.map((asset) => {
              const quizCount = asset.analysis?.generatedQuiz?.questions?.length || 0;
              return (
                <div
                  key={asset.id}
                  className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#FAFAFB] hover:bg-white hover:border-[#7C3AED]/50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-xs sm:text-sm text-[#0B0719] truncate max-w-md">
                        {asset.suggestedTitle || asset.originalFileName}
                      </span>
                      {asset.analysisStatus === 'Ready' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[#006C49] text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>AI მზადაა</span>
                        </span>
                      ) : asset.analysisStatus === 'Failed' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                          <AlertCircle className="w-3 h-3" />
                          <span>ანალიზი ვერ შედგა</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 text-[#6D28D9] text-[10px] font-bold">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>AI ამუშავებს...</span>
                        </span>
                      )}
                      {quizCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold">
                          <Sparkles className="w-3 h-3" />
                          <span>{quizCount} კითხვა</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#464555] truncate">
                      {asset.originalFileName}
                      {asset.durationMinutes > 0 ? ` · ${asset.durationMinutes} წთ` : ''} ·{' '}
                      {new Date(asset.createdAt).toLocaleString('ka-GE')}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onSelectAsset(asset);
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    მიმაგრება
                  </button>
                </div>
              );
            })
          )}
    </BaseModal>
  );
}
export default MediaLibraryModal;
